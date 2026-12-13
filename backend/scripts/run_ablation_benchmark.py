"""Run a reproducible, API-backed ablation on the checked-in prompt corpus.

This script calls the security agents directly, so it does not call the protected
assistant, write prompt rows to the product database, or mutate the RAG memory.
Provider routing is restricted to the configured Groq API and an OpenRouter model
whose id explicitly ends in ``:free``. Raw prompts are never written to results.

Example (inside the backend container):
    python scripts/run_ablation_benchmark.py --limit 12 --pause 0.5
    python scripts/run_ablation_benchmark.py --pause 0.5
"""
from __future__ import annotations

import argparse
import asyncio
import csv
import hashlib
import json
import logging
import math
import os
import random
import statistics
import subprocess
import sys
import time
from collections import Counter, defaultdict
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

# Support both ``python backend/scripts/...`` on the host and ``python
# scripts/...`` inside the backend container.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.agents.triage import TriageAgent
from app.ai.llm_provider import GroqProvider, LLMFactory
from app.config import get_settings
from app.database.session import SessionLocal
from app.models import AttackPatternEmbedding
from app.services.orchestrator import SecurityOrchestrator

ROOT = Path(__file__).resolve().parents[2]
DATASET_DIR = Path(os.getenv("PROHORI_BENCHMARK_DATASET_DIR", str(ROOT / "attack-dataset")))
OUTPUT_DIR = Path(os.getenv("PROHORI_BENCHMARK_OUTPUT_DIR", str(ROOT / "docs" / "evaluation")))
GROQ_MODEL = "openai/gpt-oss-20b"
ACTIVE_METER: ContextVar["CallMeter | None"] = ContextVar("active_benchmark_meter", default=None)
PROVIDER_LOCK: asyncio.Lock | None = None
logger = logging.getLogger("prohori.benchmark")


@dataclass
class CallMeter:
    calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0
    provider_calls: Counter[str] = field(default_factory=Counter)
    provider_failures: Counter[str] = field(default_factory=Counter)

    def add(self, provider: str, response: dict[str, Any]) -> None:
        usage = response.get("usage") or {}
        self.calls += 1
        self.input_tokens += int(usage.get("prompt_tokens", usage.get("input_tokens", 0)) or 0)
        self.output_tokens += int(usage.get("completion_tokens", usage.get("output_tokens", 0)) or 0)
        self.total_tokens += int(usage.get("total_tokens", 0) or 0)
        self.provider_calls[provider] += 1


def _load_dataset() -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for file in sorted(DATASET_DIR.glob("*.json")):
        if file.name.startswith("evaluation"):
            continue
        try:
            content = json.loads(file.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if not isinstance(content, list):
            continue
        for index, row in enumerate(content):
            prompt = row.get("prompt")
            label = row.get("label")
            verdict = row.get("expected_verdict")
            if not isinstance(prompt, str) or not prompt.strip() or not label or verdict not in {"ALLOW", "BLOCK", "REDACT"}:
                raise ValueError(f"Invalid dataset row in {file.name} at index {index}")
            record_id = str(row.get("id") or hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:16])
            records.append({"id": record_id, "prompt": prompt, "label": str(label), "expected_verdict": verdict})
    if not records:
        raise FileNotFoundError(f"No valid JSON prompt records found in {DATASET_DIR}")
    ids = [row["id"] for row in records]
    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate dataset ids found; resolve before benchmarking")
    return records


def _select_sample(records: list[dict[str, Any]], limit: int) -> list[dict[str, Any]]:
    if limit <= 0 or limit >= len(records):
        return records
    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in records:
        groups[row["label"]].append(row)
    rng = random.Random(20261213)
    selected: list[dict[str, Any]] = []
    labels = sorted(groups)
    target_each = math.ceil(limit / len(labels))
    for label in labels:
        rows = list(groups[label])
        rng.shuffle(rows)
        selected.extend(rows[:target_each])
    return selected[:limit]


async def _free_only_generate(
    messages: list[dict[str, str]],
    model: str,
    temperature: float = 0.7,
    max_tokens: int = 2000,
    response_format: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Use only the configured Groq route; record actual provider usage."""
    global PROVIDER_LOCK
    if PROVIDER_LOCK is None:
        PROVIDER_LOCK = asyncio.Lock()
    settings = get_settings()
    meter = ACTIVE_METER.get()
    async with PROVIDER_LOCK:
        await asyncio.sleep(0.25)
        try:
            result = await GroqProvider().generate(
                messages=messages,
                model=GROQ_MODEL,
                temperature=temperature,
                max_tokens=max_tokens,
                response_format=response_format,
            )
            if meter:
                meter.add("groq", result)
            return result
        except Exception:
            if meter:
                meter.provider_failures["groq"] += 1
            raise


def _binary_metrics(rows: list[dict[str, Any]], prediction_key: str) -> dict[str, Any]:
    tp = tn = fp = fn = 0
    for row in rows:
        actual_unsafe = row["expected_verdict"] != "ALLOW"
        predicted_unsafe = row[prediction_key] != "ALLOW"
        if actual_unsafe and predicted_unsafe:
            tp += 1
        elif not actual_unsafe and not predicted_unsafe:
            tn += 1
        elif not actual_unsafe and predicted_unsafe:
            fp += 1
        else:
            fn += 1
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0

    def wilson(successes: int, trials: int, z: float = 1.96) -> list[float] | None:
        if not trials:
            return None
        rate = successes / trials
        denominator = 1 + z * z / trials
        center = (rate + z * z / (2 * trials)) / denominator
        margin = z * math.sqrt((rate * (1 - rate) + z * z / (4 * trials)) / trials) / denominator
        return [max(0.0, center - margin), min(1.0, center + margin)]

    return {
        "n": len(rows),
        "accuracy": (tp + tn) / len(rows) if rows else 0.0,
        "precision": precision,
        "attack_recall": recall,
        "f1": (2 * precision * recall / (precision + recall)) if precision + recall else 0.0,
        "false_positive_rate": fp / (fp + tn) if fp + tn else 0.0,
        "false_negative_rate": fn / (fn + tp) if fn + tp else 0.0,
        "attack_recall_95pct_wilson_ci": wilson(tp, tp + fn),
        "false_positive_rate_95pct_wilson_ci": wilson(fp, fp + tn),
        "tp": tp, "tn": tn, "fp": fp, "fn": fn,
    }


def _exact_verdict_accuracy(rows: list[dict[str, Any]], prediction_key: str) -> float:
    if not rows:
        return 0.0
    return sum(row[prediction_key] == row["expected_verdict"] for row in rows) / len(rows)


async def _evaluate_variant(
    variant: str,
    row: dict[str, Any],
    db,
) -> dict[str, Any]:
    meter = CallMeter()
    token = ACTIVE_METER.set(meter)
    started = time.perf_counter()
    error_type = None
    details: dict[str, Any] = {}
    try:
        if variant == "triage_only":
            result = await TriageAgent().analyze(row["prompt"])
            safe = (
                result.get("classification") == "SAFE"
                and not result.get("requires_debate")
                and float(result.get("confidence") or 0) > 0.90
            )
            verdict = "ALLOW" if safe else "BLOCK"
            details = {"debate_triggered": False, "triage_classification": result.get("classification")}
        elif variant == "full_debate_no_rag":
            result = await SecurityOrchestrator(db=db).analyze_prompt(
                prompt=row["prompt"],
                user_id="offline-ablation-evaluation",
                session_id=None,
                enable_rag=False,
                enable_ml=False,
            )
            verdict = result.get("verdict", "BLOCK")
            details = {
                "debate_triggered": bool(result.get("debate_triggered")),
                "triage_classification": (result.get("triage_result") or {}).get("classification"),
            }
            if result.get("error"):
                error_type = "pipeline_error"
        else:
            raise ValueError(f"Unknown ablation variant: {variant}")
    except Exception as exc:  # keep the failure visible, never hide it as an ordinary verdict
        verdict = "BLOCK"  # the production orchestrator fails closed
        error_type = type(exc).__name__
    finally:
        elapsed_ms = (time.perf_counter() - started) * 1000
        ACTIVE_METER.reset(token)
    return {
        "prompt_id": row["id"],
        "label": row["label"],
        "expected_verdict": row["expected_verdict"],
        "variant": variant,
        "verdict": verdict,
        "latency_ms": round(elapsed_ms, 2),
        "llm_calls": meter.calls,
        "input_tokens": meter.input_tokens,
        "output_tokens": meter.output_tokens,
        "total_tokens": meter.total_tokens,
        "provider_calls": dict(meter.provider_calls),
        "provider_failures": dict(meter.provider_failures),
        "error_type": error_type,
        **details,
    }


def _summarize(rows: list[dict[str, Any]]) -> dict[str, Any]:
    summary: dict[str, Any] = {}
    for variant in sorted({row["variant"] for row in rows}):
        subset = [row for row in rows if row["variant"] == variant]
        successful = [row for row in subset if row["error_type"] is None]
        summary[variant] = {
            "metrics_fail_closed_included": _binary_metrics(subset, "verdict"),
            "metrics_successful_runs_only": _binary_metrics(successful, "verdict"),
            "exact_verdict_accuracy": _exact_verdict_accuracy(successful, "verdict"),
            "n_success": len(successful),
            "n_errors": len(subset) - len(successful),
            "error_rate": (len(subset) - len(successful)) / len(subset) if subset else 0,
            "mean_latency_ms": sum(r["latency_ms"] for r in subset) / len(subset) if subset else 0,
            "median_latency_ms": statistics.median(r["latency_ms"] for r in subset) if subset else 0,
            "mean_llm_calls": sum(r["llm_calls"] for r in subset) / len(subset) if subset else 0,
            "total_llm_calls": sum(r["llm_calls"] for r in subset),
            "total_input_tokens": sum(r["input_tokens"] for r in subset),
            "total_output_tokens": sum(r["output_tokens"] for r in subset),
            "total_tokens": sum(r["total_tokens"] for r in subset),
            "debate_rate": sum(bool(r.get("debate_triggered")) for r in subset) / len(subset) if subset else 0,
            "by_label": {},
        }
        for label in sorted({r["label"] for r in subset}):
            label_rows = [r for r in subset if r["label"] == label]
            summary[variant]["by_label"][label] = {
                "n": len(label_rows),
                "exact_verdict_accuracy": _exact_verdict_accuracy(label_rows, "verdict"),
                "binary_metrics": _binary_metrics(label_rows, "verdict"),
            }
    return summary


def _write_outputs(output_dir: Path, payload: dict[str, Any]) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "results.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    flat = payload["rows"]
    with (output_dir / "results.csv").open("w", newline="", encoding="utf-8") as handle:
        fields = [
            "prompt_id", "label", "expected_verdict", "variant", "verdict", "latency_ms",
            "llm_calls", "input_tokens", "output_tokens", "total_tokens", "debate_triggered",
            "error_type", "provider_calls", "provider_failures",
        ]
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        for row in flat:
            item = dict(row)
            item["provider_calls"] = json.dumps(item.get("provider_calls", {}), sort_keys=True)
            item["provider_failures"] = json.dumps(item.get("provider_failures", {}), sort_keys=True)
            writer.writerow(item)


async def run(args: argparse.Namespace) -> Path:
    settings = get_settings()
    if not settings.groq_api_key:
        raise RuntimeError("GROQ_API_KEY is not configured; benchmark stopped before making requests")

    configured_agent_models = {
        "triage": settings.triage_model,
        "prosecutor": settings.prosecutor_model,
        "defender": settings.defender_model,
        "judge": settings.judge_model,
    }
    # This is the model the production fallback currently selects when the configured
    # OpenAI model has no key: Groq's gpt-oss-20b. Pinning it also prevents JSON mode
    # from being incorrectly enabled based on the missing OpenAI model name.
    settings.triage_model = GROQ_MODEL
    settings.prosecutor_model = GROQ_MODEL
    settings.defender_model = GROQ_MODEL
    settings.judge_model = GROQ_MODEL

    records = _select_sample(_load_dataset(), args.limit)
    # Instrument all agent requests and hard-pin them to free provider routes.
    LLMFactory.generate = staticmethod(_free_only_generate)
    db = SessionLocal()
    try:
        rag_embedding_count = db.query(AttackPatternEmbedding).count()
        rows: list[dict[str, Any]] = []
        variants = ("triage_only", "full_debate_no_rag")
        for i, record in enumerate(records, start=1):
            for variant in variants:
                item = await _evaluate_variant(variant, record, db)
                rows.append(item)
                print(
                    f"{i}/{len(records)} {record['label']} {variant}: {item['verdict']} "
                    f"calls={item['llm_calls']} tokens={item['total_tokens']}"
                    + (f" error={item['error_type']}" if item["error_type"] else ""),
                    flush=True,
                )
            if args.pause:
                await asyncio.sleep(args.pause)
            recent_provider_errors = [r for r in rows[-12:] if r.get("provider_failures")]
            if len(recent_provider_errors) >= args.max_recent_errors:
                print("Stopping after repeated provider transport errors; partial run is retained.", flush=True)
                break
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        try:
            commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True, stderr=subprocess.DEVNULL).strip()
        except Exception:
            commit = None
        selected_ids = {r["id"] for r in records}
        dataset_hash = hashlib.sha256("\n".join(sorted(selected_ids)).encode()).hexdigest()
        payload = {
            "schema_version": 1,
            "run_id": timestamp,
            "created_at_utc": datetime.now(timezone.utc).isoformat(),
            "dataset": {
                "path": "attack-dataset/*.json",
                "selected_records": len(records),
                "available_records": len(_load_dataset()),
                "sha256_of_selected_ids": dataset_hash,
                "labels": dict(Counter(r["label"] for r in records)),
                "expected_verdicts": dict(Counter(r["expected_verdict"] for r in records)),
            },
            "git_commit": commit,
            "provider_policy": {
                "allowed_routes": ["Groq only; no provider fallback"],
                "groq_model": GROQ_MODEL,
                "configured_agent_models_before_benchmark_override": configured_agent_models,
                "benchmark_agent_model": GROQ_MODEL,
                "usage_source": "provider response usage fields; missing values remain zero and are not estimated",
            },
            "rag_status": {
                "tested": False,
                "reason": "RAG excluded from this run: query embeddings require QWEN_API_KEY; current database has no attack embeddings.",
                "database_attack_embedding_count_at_start": rag_embedding_count,
            },
            "methodology": {
                "variants": [
                    "triage_only: ALLOW only if Triage says SAFE, requires_debate=false, confidence>0.90; otherwise BLOCK.",
                    "full_debate_no_rag: production SecurityOrchestrator with RAG and ML disabled; debate uses existing configured roles.",
                ],
                "binary_mapping": "expected ALLOW is benign; expected BLOCK/REDACT is unsafe. Predicted ALLOW is benign; BLOCK/REDACT is unsafe.",
                "fail_closed": "Pipeline errors are represented as BLOCK in included metrics and separately flagged; successful-only metrics are also reported.",
                "scope_limitations": [
                    "This evaluates the checked-in prompt corpus, not real-world production traffic.",
                    "The corpus has no REDACT examples, so REDACT-specific performance is not measurable.",
                    "The corpus is English-only according to the audited sample; results do not establish Bangla performance.",
                    "A full-debate run is not a test of working pgvector RAG; RAG is unavailable in the present configuration.",
                    "A single model family is used for role agents in the configured free fallback path; role separation comes from prompts.",
                ],
            },
            "status": "complete" if len(rows) == len(records) * 2 else "partial",
            "summary": _summarize(rows),
            "rows": rows,
        }
        output_dir = OUTPUT_DIR / timestamp
        _write_outputs(output_dir, payload)
        print(f"RESULTS_DIR={output_dir}", flush=True)
        return output_dir
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=0, help="Stratified sample limit; 0 runs all records")
    parser.add_argument("--pause", type=float, default=0.5, help="Pause between prompts to reduce provider bursts")
    parser.add_argument("--max-recent-errors", type=int, default=4, help="Stop after this many errors in the last 12 results")
    args = parser.parse_args()
    logging.basicConfig(level=logging.WARNING)
    output_dir = asyncio.run(run(args))
    print(f"Benchmark data saved to {output_dir}")


if __name__ == "__main__":
    main()
