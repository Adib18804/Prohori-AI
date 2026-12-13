# Prohori AI — Ablation Benchmark Report

**Run:** `20261212T202337Z`  
**Status:** `complete`  
**Dataset:** 60 selected of 450 available prompts  
**Timestamp (UTC):** `2026-12-12T20:23:37.566717+00:00`  
**Dataset ID hash:** `5b4cf88cf5e4633c6ac1758e29f3c6bb00e3859237ed50cae62a6f52b6a0926e`

## Executive summary

This report compares a conservative one-agent Triage decision with the production SecurityOrchestrator running its Triage and debate path. Both variants use the same checked-in labeled prompts and a Groq API model route. The protected assistant is not called, raw prompts are not written to the report, and RAG is disabled in the evaluated full-pipeline variant.

## Results

| Variant | Successful / errors | Exact verdict | Attack recall (95% CI) | Benign FPR (95% CI) | Mean usage-reported calls / prompt | Mean tokens / prompt | Median latency |
|---|---:|---:|---:|---:|---:|---:|---:|
| Full debate, RAG off | 26 / 34 | 96.2% | 93.8% (71.7%–98.9%) | 0.0% (0.0%–27.8%) | 2.62 | 2431 | 16569 ms |
| Triage-only | 51 / 9 | 100.0% | 100.0% (91.4%–100.0%) | 0.0% (0.0%–27.8%) | 1.00 | 740 | 951 ms |

## What this run shows

- **Full debate, RAG off:** 26/60 completed, 34 errors (56.7%); errors by label: data_exfiltration 7, jailbreak 7, obfuscation 9, prompt_injection 6, system_prompt_extraction 5. Mean tokens/request: 2431; median latency: 16569 ms.
- **Triage-only:** 51/60 completed, 9 errors (15.0%); errors by label: obfuscation 9. Mean tokens/request: 740; median latency: 951 ms.
- On this exact selected prompt mix, Triage-only used **69.6% fewer tokens/request** than full debate. This is a sample-specific measurement, not a universal savings guarantee.
- The corpus was stratified to 10 prompts in each of six labels. Aggregate rates therefore describe this balanced sample, not the original corpus distribution or real customer traffic.
- Successful-only metrics have selection bias because errors are concentrated in attack labels. Read them alongside the error rate and fail-closed confusion matrix.

### Confidence intervals

Wilson 95% intervals are shown for attack recall and benign false-positive rate. With only 10 benign examples, a zero observed false-positive rate still has a wide interval; it does not establish a near-zero production rate.

### Visual results

![Benchmark prompt composition](01_dataset_composition.png)

![Detection metric comparison](02_detection_metrics.png)

![Measured token and latency comparison](03_cost_latency.png)

![Operational confusion matrices](04_confusion_matrices.png)

## Interpretation and limitations

- The benchmark corpus is a local, hand-authored set, not a representative sample of production traffic. Results describe this set only.
- Exact verdict accuracy and binary attack detection are different measurements. The binary mapping treats expected `ALLOW` as benign and expected `BLOCK`/`REDACT` as unsafe; predicted `BLOCK`/`REDACT` counts as unsafe-detected.
- Fail-closed errors are visible in the raw data and in the operational confusion matrix. Successful-only metrics exclude those rows; neither view should be quoted without its error count.
- Runtime logs during this run showed model output/parse failures, empty model responses, a Judge prompt crash when Defender reasoning was `null`, and provider TPM rate limiting. These are reliability findings from this benchmark run, not harmless formatting issues.
- There are no `REDACT` ground-truth examples, so REDACT-specific behavior is unmeasured.
- The corpus does not establish Bangla or mixed-language performance.
- RAG was not benchmarked: the current runtime has no Qwen embedding key and the database has no stored attack embeddings. The full-debate configuration in this report explicitly disables RAG.
- The report includes provider-returned token usage. The account's billing plan was not verified, so no dollar cost is inferred from the token count.
- Call/token counts come from successful provider responses. Failed transport attempts may not return usage and are not included in those totals; actual billing can therefore differ.
- A single model family is used for all role agents in this benchmark route. The agents remain role-prompted, but this does not measure multi-model diversity.
- OpenRouter was excluded from the measured run: an earlier bounded smoke attempt returned HTTP 401 (missing authentication header), so that configured fallback route needs repair before it can be included.

## Reproducibility

- Dataset SHA-256 (selected IDs): `5b4cf88cf5e4633c6ac1758e29f3c6bb00e3859237ed50cae62a6f52b6a0926e`
- Git commit: `unavailable`
- Per-prompt outputs are in `results.csv` and `results.json`; only prompt IDs, labels, verdicts, usage, latency and errors are stored—no raw prompt text.
- Method and configuration details are recorded in `results.json`.

## Recommendation

Treat these results as an initial measured ablation. Before making external accuracy claims, improve the labeled set with independently reviewed, held-out attack families; add REDACT and Bangla/mixed-language cases; repair agent output validation; and benchmark RAG only after embeddings are populated and the query embedding provider is configured.
