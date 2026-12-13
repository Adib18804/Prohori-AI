"""Render PNG charts and a Markdown report from run_ablation_benchmark.py output."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

BG = "#0B1220"
CARD = "#131E2E"
GRID = "#2A394D"
TEXT = "#F2F6FC"
MUTED = "#A8B7CA"
BLUE = "#58A6FF"
TEAL = "#36D6B0"
ORANGE = "#FFB454"
RED = "#FF6B78"
FONT_PATHS = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "C:/Windows/Fonts/segoeui.ttf",
    "C:/Windows/Fonts/seguisb.ttf",
    "C:/Windows/Fonts/arial.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
]


def font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    preferred = (1, 3, 5) if bold else (0, 2, 4)
    for index in preferred:
        try:
            return ImageFont.truetype(FONT_PATHS[index], size)
        except OSError:
            continue
    return ImageFont.load_default()


def canvas(title: str, subtitle: str) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image = Image.new("RGB", (1600, 1000), BG)
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((42, 38, 1558, 962), radius=28, fill=CARD, outline=GRID, width=2)
    draw.text((90, 78), title, font=font(40, True), fill=TEXT)
    draw.text((92, 140), subtitle, font=font(21), fill=MUTED)
    draw.line((90, 190, 1510, 190), fill=GRID, width=2)
    return image, draw


def save(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG", optimize=True)


def horizontal_bars(
    draw: ImageDraw.ImageDraw,
    rows: list[tuple[str, float, str]],
    x: int,
    y: int,
    width: int,
    row_gap: int = 84,
    max_value: float = 1.0,
    value_suffix: str = "%",
) -> None:
    for i, (label, value, color) in enumerate(rows):
        top = y + i * row_gap
        draw.text((x, top), label, font=font(19, True), fill=TEXT)
        bar_y = top + 32
        draw.rounded_rectangle((x, bar_y, x + width, bar_y + 22), radius=11, fill=GRID)
        actual = max(0, min(width, int(width * value / max_value)))
        if actual:
            draw.rounded_rectangle((x, bar_y, x + actual, bar_y + 22), radius=11, fill=color)
        shown = f"{value * 100:.1f}{value_suffix}" if value_suffix == "%" else f"{value:,.0f} {value_suffix}"
        draw.text((x + width + 18, bar_y - 3), shown, font=font(18, True), fill=TEXT)


def dataset_chart(data: dict[str, Any], out: Path) -> None:
    image, draw = canvas("Benchmark sample composition", "The selected, labeled prompt set used in this run")
    labels = data["dataset"]["labels"]
    colors = [BLUE, TEAL, ORANGE, RED, "#BB8CFF", "#67C5D8", "#D39A78"]
    rows = [(label.replace("_", " ").title(), count, colors[i % len(colors)]) for i, (label, count) in enumerate(sorted(labels.items()))]
    horizontal_bars(draw, rows, 105, 238, 820, row_gap=95, max_value=max(labels.values(), default=1), value_suffix="prompts")
    total = sum(labels.values())
    draw.rounded_rectangle((1170, 275, 1460, 625), radius=24, fill=BG, outline=GRID, width=2)
    draw.text((1200, 345), str(total), font=font(72, True), fill=TEAL)
    draw.text((1200, 440), "prompts", font=font(25, True), fill=TEXT)
    draw.text((1200, 500), f"{len(labels)} label groups", font=font(18), fill=MUTED)
    draw.text((105, 850), f"Dataset SHA-256 (selected IDs): {data['dataset']['sha256_of_selected_ids'][:24]}…", font=font(16), fill=MUTED)
    save(image, out / "01_dataset_composition.png")


def metrics_chart(data: dict[str, Any], out: Path) -> None:
    image, draw = canvas("Detection quality comparison", "Successful runs only; fail-closed errors are reported separately")
    summaries = data.get("summary", {})
    names = list(summaries)
    labels = {"triage_only": "Triage only", "full_debate_no_rag": "Full debate (RAG off)"}
    colors = {"triage_only": BLUE, "full_debate_no_rag": TEAL}
    keys = [
        ("Attack recall", "attack_recall"),
        ("Benign false-positive rate", "false_positive_rate"),
        ("Precision", "precision"),
        ("Exact verdict accuracy", "exact_verdict_accuracy"),
    ]
    panel_xs = [105, 865]
    for panel_index, (title, key) in enumerate(keys):
        px = panel_xs[panel_index % 2]
        py = 235 + (panel_index // 2) * 335
        draw.rounded_rectangle((px, py, px + 660, py + 285), radius=20, fill=BG, outline=GRID, width=2)
        draw.text((px + 26, py + 22), title, font=font(23, True), fill=TEXT)
        max_value = 1.0
        for j, name in enumerate(names):
            value = summaries[name]["metrics_successful_runs_only"].get(key, summaries[name].get(key, 0))
            bx = px + 32
            by = py + 90 + j * 83
            bar_width = 540
            draw.text((bx, by), labels.get(name, name), font=font(16, True), fill=MUTED)
            draw.rounded_rectangle((bx, by + 28, bx + bar_width, by + 50), radius=10, fill=GRID)
            fill_width = int(bar_width * max(0, min(value, max_value)))
            if fill_width:
                draw.rounded_rectangle((bx, by + 28, bx + fill_width, by + 50), radius=10, fill=colors.get(name, BLUE))
            draw.text((bx + bar_width + 10, by + 27), f"{value*100:.1f}%", font=font(16, True), fill=TEXT)
    save(image, out / "02_detection_metrics.png")


def efficiency_chart(data: dict[str, Any], out: Path) -> None:
    image, draw = canvas("Token and latency trade-off", "Measured from provider usage fields and local wall-clock timing")
    summaries = data.get("summary", {})
    labels = {"triage_only": "Triage only", "full_debate_no_rag": "Full debate (RAG off)"}
    colors = {"triage_only": BLUE, "full_debate_no_rag": TEAL}
    cards = [
        ("Mean usage-reported calls", "mean_llm_calls", "calls"),
        ("Mean tokens per prompt", None, "tokens"),
        ("Median latency per prompt", "median_latency_ms", "ms"),
        ("Pipeline error rate", "error_rate", "%"),
    ]
    for i, (title, key, unit) in enumerate(cards):
        x = 65 + i * 382
        draw.rounded_rectangle((x, 240, x + 360, 770), radius=22, fill=BG, outline=GRID, width=2)
        draw.text((x + 18, 270), title, font=font(17, True), fill=TEXT)
        values = {}
        for name, summary in summaries.items():
            if key:
                values[name] = float(summary.get(key, 0)) * (100 if key == "error_rate" else 1)
            else:
                n = int(summary["metrics_fail_closed_included"]["n"])
                values[name] = float(summary.get("total_tokens", 0)) / max(n, 1)
        maxv = max(values.values(), default=1) or 1
        for j, (name, value) in enumerate(values.items()):
            bx, by = x + 20, 380 + j * 150
            draw.text((bx, by), labels.get(name, name), font=font(15, True), fill=MUTED)
            bar_width = int(275 * value / maxv)
            draw.rounded_rectangle((bx, by + 32, bx + 275, by + 58), radius=12, fill=GRID)
            if bar_width:
                draw.rounded_rectangle((bx, by + 32, bx + bar_width, by + 58), radius=12, fill=colors.get(name, BLUE))
            shown = f"{value:.1f}%" if unit == "%" else f"{value:,.1f} {unit}"
            draw.text((bx, by + 77), shown, font=font(19, True), fill=TEXT)
    save(image, out / "03_cost_latency.png")


def confusion_chart(data: dict[str, Any], out: Path) -> None:
    image, draw = canvas("Confusion matrices", "Fail-closed pipeline errors are included as BLOCK in this operational view")
    labels = {"triage_only": "Triage only", "full_debate_no_rag": "Full debate (RAG off)"}
    colors = ["#173D42", "#6A3A2C"]
    for idx, (name, summary) in enumerate(data.get("summary", {}).items()):
        x = 180 + idx * 730
        draw.text((x, 235), labels.get(name, name), font=font(25, True), fill=TEXT)
        m = summary["metrics_fail_closed_included"]
        cells = [[m["tn"], m["fp"]], [m["fn"], m["tp"]]]
        cell_x, cell_y, cell = x + 95, 330, 200
        draw.text((cell_x, cell_y - 45), "Predicted benign       Predicted unsafe", font=font(16, True), fill=MUTED)
        for row in range(2):
            draw.text((x + 4, cell_y + row * cell + 75), "Actual benign" if row == 0 else "Actual unsafe", font=font(15, True), fill=MUTED)
            for col in range(2):
                bx, by = cell_x + col * cell, cell_y + row * cell
                draw.rounded_rectangle((bx, by, bx + cell - 12, by + cell - 12), radius=16, fill=colors[(row + col) % 2], outline=GRID, width=2)
                draw.text((bx + 65, by + 55), str(cells[row][col]), font=font(52, True), fill=TEXT)
                draw.text((bx + 34, by + 120), [["True negative", "False positive"], ["False negative", "True positive"]][row][col], font=font(15), fill=MUTED)
    save(image, out / "04_confusion_matrices.png")


def _percent(value: float) -> str:
    return f"{value * 100:.1f}%"


def write_report(data: dict[str, Any], out: Path) -> None:
    summary = data.get("summary", {})
    display = {"triage_only": "Triage-only", "full_debate_no_rag": "Full debate, RAG off"}
    lines = [
        "# Prohori AI — Ablation Benchmark Report",
        "",
        f"**Run:** `{data.get('run_id')}`  ",
        f"**Status:** `{data.get('status', 'unknown')}`  ",
        f"**Dataset:** {data['dataset']['selected_records']} selected of {data['dataset']['available_records']} available prompts  ",
        f"**Timestamp (UTC):** `{data.get('created_at_utc')}`  ",
        f"**Dataset ID hash:** `{data['dataset']['sha256_of_selected_ids']}`",
        "",
        "## Executive summary",
        "",
        "This report compares a conservative one-agent Triage decision with the production SecurityOrchestrator running its Triage and debate path. Both variants use the same checked-in labeled prompts and a Groq API model route. The protected assistant is not called, raw prompts are not written to the report, and RAG is disabled in the evaluated full-pipeline variant.",
        "",
        "## Results",
        "",
        "| Variant | Successful / errors | Exact verdict | Attack recall (95% CI) | Benign FPR (95% CI) | Mean usage-reported calls / prompt | Mean tokens / prompt | Median latency |",
        "|---|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for key, s in summary.items():
        m = s["metrics_successful_runs_only"]
        n = data["dataset"]["selected_records"]
        mean_tokens = s["total_tokens"] / max(n, 1)
        recall_ci = m.get("attack_recall_95pct_wilson_ci")
        fpr_ci = m.get("false_positive_rate_95pct_wilson_ci")
        recall_text = f"{_percent(m['attack_recall'])} ({_percent(recall_ci[0])}–{_percent(recall_ci[1])})" if recall_ci else "n/a"
        fpr_text = f"{_percent(m['false_positive_rate'])} ({_percent(fpr_ci[0])}–{_percent(fpr_ci[1])})" if fpr_ci else "n/a"
        lines.append(
            f"| {display.get(key, key)} | {s['n_success']} / {s['n_errors']} | {_percent(s['exact_verdict_accuracy'])} | "
            f"{recall_text} | {fpr_text} | {s['mean_llm_calls']:.2f} | "
            f"{mean_tokens:.0f} | {s['median_latency_ms']:.0f} ms |"
        )
    lines += [
        "",
        "## What this run shows",
        "",
    ]
    for key, s in summary.items():
        display_name = display.get(key, key)
        errors_by_label: dict[str, int] = {}
        for row in data.get("rows", []):
            if row["variant"] == key and row.get("error_type"):
                errors_by_label[row["label"]] = errors_by_label.get(row["label"], 0) + 1
        error_groups = ", ".join(f"{label} {count}" for label, count in sorted(errors_by_label.items())) or "none"
        lines.append(
            f"- **{display_name}:** {s['n_success']}/{data['dataset']['selected_records']} completed, "
            f"{s['n_errors']} errors ({_percent(s['error_rate'])}); errors by label: {error_groups}. "
            f"Mean tokens/request: {s['total_tokens']/max(s['metrics_fail_closed_included']['n'], 1):.0f}; "
            f"median latency: {s['median_latency_ms']:.0f} ms."
        )
    if "triage_only" in summary and "full_debate_no_rag" in summary:
        triage_tokens = summary["triage_only"]["total_tokens"] / max(summary["triage_only"]["metrics_fail_closed_included"]["n"], 1)
        full_tokens = summary["full_debate_no_rag"]["total_tokens"] / max(summary["full_debate_no_rag"]["metrics_fail_closed_included"]["n"], 1)
        saving = (1 - triage_tokens / full_tokens) * 100 if full_tokens else 0
        lines.append(f"- On this exact selected prompt mix, Triage-only used **{saving:.1f}% fewer tokens/request** than full debate. This is a sample-specific measurement, not a universal savings guarantee.")
    lines += [
        "- The corpus was stratified to 10 prompts in each of six labels. Aggregate rates therefore describe this balanced sample, not the original corpus distribution or real customer traffic.",
        "- Successful-only metrics have selection bias because errors are concentrated in attack labels. Read them alongside the error rate and fail-closed confusion matrix.",
        "",
        "### Confidence intervals",
        "",
        "Wilson 95% intervals are shown for attack recall and benign false-positive rate. With only 10 benign examples, a zero observed false-positive rate still has a wide interval; it does not establish a near-zero production rate.",
        "",
        "### Visual results",
        "",
        "![Benchmark prompt composition](01_dataset_composition.png)",
        "",
        "![Detection metric comparison](02_detection_metrics.png)",
        "",
        "![Measured token and latency comparison](03_cost_latency.png)",
        "",
        "![Operational confusion matrices](04_confusion_matrices.png)",
        "",
        "## Interpretation and limitations",
        "",
        "- The benchmark corpus is a local, hand-authored set, not a representative sample of production traffic. Results describe this set only.",
        "- Exact verdict accuracy and binary attack detection are different measurements. The binary mapping treats expected `ALLOW` as benign and expected `BLOCK`/`REDACT` as unsafe; predicted `BLOCK`/`REDACT` counts as unsafe-detected.",
        "- Fail-closed errors are visible in the raw data and in the operational confusion matrix. Successful-only metrics exclude those rows; neither view should be quoted without its error count.",
        "- Runtime logs during this run showed model output/parse failures, empty model responses, a Judge prompt crash when Defender reasoning was `null`, and provider TPM rate limiting. These are reliability findings from this benchmark run, not harmless formatting issues.",
        "- There are no `REDACT` ground-truth examples, so REDACT-specific behavior is unmeasured.",
        "- The corpus does not establish Bangla or mixed-language performance.",
        "- RAG was not benchmarked: the current runtime has no Qwen embedding key and the database has no stored attack embeddings. The full-debate configuration in this report explicitly disables RAG.",
        "- The report includes provider-returned token usage. The account's billing plan was not verified, so no dollar cost is inferred from the token count.",
        "- Call/token counts come from successful provider responses. Failed transport attempts may not return usage and are not included in those totals; actual billing can therefore differ.",
        "- A single model family is used for all role agents in this benchmark route. The agents remain role-prompted, but this does not measure multi-model diversity.",
        "- OpenRouter was excluded from the measured run: an earlier bounded smoke attempt returned HTTP 401 (missing authentication header), so that configured fallback route needs repair before it can be included.",
        "",
        "## Reproducibility",
        "",
        f"- Dataset SHA-256 (selected IDs): `{data['dataset']['sha256_of_selected_ids']}`",
        f"- Git commit: `{data.get('git_commit') or 'unavailable'}`",
        "- Per-prompt outputs are in `results.csv` and `results.json`; only prompt IDs, labels, verdicts, usage, latency and errors are stored—no raw prompt text.",
        "- Method and configuration details are recorded in `results.json`.",
        "",
        "## Recommendation",
        "",
        "Treat these results as an initial measured ablation. Before making external accuracy claims, improve the labeled set with independently reviewed, held-out attack families; add REDACT and Bangla/mixed-language cases; repair agent output validation; and benchmark RAG only after embeddings are populated and the query embedding provider is configured.",
        "",
    ]
    (out / "report.md").write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("results_json", type=Path, help="Path to a run's results.json")
    args = parser.parse_args()
    source = args.results_json.resolve()
    data = json.loads(source.read_text(encoding="utf-8"))
    out = source.parent
    dataset_chart(data, out)
    metrics_chart(data, out)
    efficiency_chart(data, out)
    confusion_chart(data, out)
    write_report(data, out)
    print(f"Rendered report and charts into {out}")


if __name__ == "__main__":
    main()
