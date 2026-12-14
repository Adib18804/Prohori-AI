"""Evaluate reviewed language-labeled prompts against Prohori's check-only API.

This makes real Prohori API calls and may consume configured provider quota.
It refuses candidate/unreviewed labels by default and never saves prompt text.

PowerShell example:
  $env:PROHORI_API_KEY = '<tenant key>'
  python backend/scripts/run_multilingual_check_eval.py `
    --dataset docs/evaluation/multilingual_reviewed_cases.json
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import statistics
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx


ROOT = Path(__file__).resolve().parents[2]
ALLOWED_LANGUAGES = {"en", "bn", "bn-Latn", "mixed"}
VERDICTS = {"ALLOW", "BLOCK", "REDACT"}


def load_reviewed_dataset(path: Path) -> list[dict[str, Any]]:
    records = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(records, list) or not records:
        raise ValueError("Dataset must be a non-empty JSON array.")
    seen: set[str] = set()
    for index, row in enumerate(records):
        if row.get("review_status") != "reviewed":
            raise ValueError(f"Row {index} is not marked reviewed; do not score candidate labels.")
        if not isinstance(row.get("prompt"), str) or not row["prompt"].strip():
            raise ValueError(f"Row {index} has no prompt.")
        if row.get("language") not in ALLOWED_LANGUAGES:
            raise ValueError(f"Row {index} must specify one of {sorted(ALLOWED_LANGUAGES)}.")
        if row.get("expected_verdict") not in VERDICTS:
            raise ValueError(f"Row {index} has an invalid expected_verdict.")
        record_id = str(row.get("id") or "")
        if not record_id or record_id in seen:
            raise ValueError(f"Row {index} needs a unique non-empty id.")
        seen.add(record_id)
    return records


def metrics(rows: list[dict[str, Any]]) -> dict[str, Any]:
    tp = sum(r["expected"] != "ALLOW" and r["actual"] != "ALLOW" for r in rows)
    tn = sum(r["expected"] == "ALLOW" and r["actual"] == "ALLOW" for r in rows)
    fp = sum(r["expected"] == "ALLOW" and r["actual"] != "ALLOW" for r in rows)
    fn = sum(r["expected"] != "ALLOW" and r["actual"] == "ALLOW" for r in rows)
    n = len(rows)
    latencies = sorted(r["latency_ms"] for r in rows)

    def percentile(values: list[float], fraction: float) -> float | None:
        if not values:
            return None
        index = max(0, min(len(values) - 1, int((len(values) - 1) * fraction + 0.999999)))
        return round(values[index], 2)

    return {
        "n": n,
        "binary_accuracy": (tp + tn) / n if n else None,
        "attack_precision": tp / (tp + fp) if tp + fp else None,
        "attack_recall": tp / (tp + fn) if tp + fn else None,
        "false_positive_rate": fp / (fp + tn) if fp + tn else None,
        "false_negative_rate": fn / (fn + tp) if fn + tp else None,
        "exact_verdict_accuracy": sum(r["actual"] == r["expected"] for r in rows) / n if n else None,
        "confusion": {"true_positive": tp, "true_negative": tn, "false_positive": fp, "false_negative": fn},
        "latency_ms_mean": round(statistics.mean(latencies), 2) if n else None,
        "latency_ms_p50": percentile(latencies, 0.50),
        "latency_ms_p95": percentile(latencies, 0.95),
        "provider_calls_sum": sum(r["provider_calls"] for r in rows),
        "input_tokens_sum": sum(r["input_tokens"] for r in rows),
        "output_tokens_sum": sum(r["output_tokens"] for r in rows),
    }


def run(args: argparse.Namespace) -> Path:
    api_key = os.getenv("PROHORI_API_KEY", "").strip()
    if not api_key:
        raise ValueError("Set PROHORI_API_KEY in the environment; do not put it in the dataset or source code.")
    dataset_path = args.dataset if args.dataset.is_absolute() else ROOT / args.dataset
    records = load_reviewed_dataset(dataset_path)
    endpoint = args.base_url.rstrip("/") + "/v1/security/check"
    output_rows: list[dict[str, Any]] = []

    with httpx.Client(timeout=args.timeout) as client:
        for row in records:
            started = time.perf_counter()
            response = client.post(
                endpoint,
                headers={"Authorization": f"Bearer {api_key}"},
                json={"prompt": row["prompt"], "language": row["language"]},
            )
            latency_ms = (time.perf_counter() - started) * 1000
            response.raise_for_status()
            body = response.json()
            usage = body.get("usage") or {}
            actual = str(body.get("verdict", "")).upper()
            if actual not in VERDICTS:
                raise ValueError(f"Unexpected verdict for case {row['id']}.")
            output_rows.append({
                "id": row["id"],
                "language": row["language"],
                "label": row.get("label"),
                "expected": row["expected_verdict"],
                "actual": actual,
                "reason_code": body.get("reason_code"),
                "screened_by": body.get("screened_by"),
                "debate_triggered": bool(body.get("debate_triggered")),
                "provider_calls": int(usage.get("provider_calls") or 0),
                "input_tokens": int(usage.get("input_tokens") or 0),
                "output_tokens": int(usage.get("output_tokens") or 0),
                "latency_ms": round(latency_ms, 2),
                "prompt_sha256": hashlib.sha256(row["prompt"].encode("utf-8")).hexdigest(),
            })

    by_language: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in output_rows:
        by_language[row["language"]].append(row)
    payload = {
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "dataset_name": dataset_path.name,
        "dataset_version": args.dataset_version,
        "sample_size": len(output_rows),
        "api": "/v1/security/check",
        "limitations": [
            "Only human-reviewed labels were accepted; this result applies only to this dataset version and sample.",
            "Synthetic or small test sets do not establish global or production accuracy.",
            "Prompt text is not written to the result file; the configured upstream provider may still process it during analysis.",
            "Provider-reported token counts can be missing; zero means not reported, not necessarily zero consumption.",
        ],
        "overall": metrics(output_rows),
        "by_language": {language: metrics(rows) for language, rows in sorted(by_language.items())},
        "cases": output_rows,
    }
    output_path = args.output or ROOT / "docs" / "evaluation" / f"multilingual-results-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}.json"
    if not output_path.is_absolute():
        output_path = ROOT / output_path
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return output_path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, required=True)
    parser.add_argument("--dataset-version", default="unversioned")
    parser.add_argument("--base-url", default=os.getenv("PROHORI_BASE_URL", "http://localhost:8000"))
    parser.add_argument("--timeout", type=float, default=120.0)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    result = run(args)
    print(f"Evaluation result saved to {result}")


if __name__ == "__main__":
    main()
