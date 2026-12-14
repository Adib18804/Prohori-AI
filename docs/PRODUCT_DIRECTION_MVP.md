# Prohori AI: MVP Product Direction

## Product statement

**Prohori AI is an explainable security-check API and AI security testing service for English, Bangla, and Banglish chatbot applications.** It checks prompt risk before the customer's chosen LLM is called. A separate OpenAI-compatible proxy is available for teams that want Prohori to call the model too.

This is a product direction and pilot plan, not a claim that language-specific accuracy, regulatory compliance, or production readiness has already been proven.

## Who it is for first

Start with Bangladesh-based software companies, AI/chatbot builders, e-commerce support automation teams, education technology services, and BPO teams that already operate an LLM-backed feature. Interview these teams before assuming willingness to pay. Banks and financial institutions may have relevant security needs, but procurement, outsourcing review, privacy, and operational evidence make them a later target.

For international expansion, target small AI SaaS teams and developers who need provider-independent checks. The product must earn that position with repeatable benchmarks, stable APIs, customer controls, and transparent data handling.

## Offers to test

### 1. Security assessment pilot (first revenue hypothesis)

- Customer-approved, synthetic or explicitly approved prompt set.
- Prohori runs safe and attack cases through the customer's chatbot workflow.
- Deliver a findings report: test coverage, false positives, missed cases, latency, provider calls, token usage when reported, and remediation suggestions.
- Offer a retest after fixes.
- Charge a fixed pilot/setup fee; validate the amount through customer interviews and paid proposals. No price is asserted as market-validated.

### 2. Security Check API subscription (product hypothesis)

- Customer server calls `POST /v1/security/check` before calling its own LLM.
- Monthly subscription includes a request allowance; charge for additional usage only after actual unit costs are measured.
- Offer a paid onboarding/integration package initially.
- Publish the provider, retention, limits, and outage behavior for each deployment.

### 3. Proxy plan (later)

- Customer points an OpenAI-compatible SDK at Prohori.
- Prohori performs checks, calls a deployment-configured model, screens output, and returns security metadata.
- Add only after the existing `/v1/models` and `/v1/chat/completions` paths pass end-to-end acceptance checks.

## Multilingual claim and evaluation

The check API accepts `language` values `en`, `bn`, `bn-Latn`, `mixed`, or `auto`. In `auto`, the current implementation uses Unicode script only as a hint; Latin-script Banglish cannot be reliably distinguished from English this way. The Bangla/Banglish regexes are candidate review signals and must not be marketed as proven coverage.

Before saying the product supports these languages with measured quality:

1. Build separate, human-reviewed English, Bangla, Banglish, and mixed-language test splits.
2. Include benign prompts, direct injection, jailbreak, system-prompt extraction, sensitive-data requests, obfuscation, and benign security education.
3. Record language, attack category, expected verdict, source, author/reviewer, review date, and dataset version. Remove real personal data and credentials.
4. Measure attack recall, false-positive rate, precision, exact verdict agreement, latency, provider calls, and token use separately by language and attack class.
5. Keep candidate prompts out of the scored set until a second reviewer has approved labels. Keep benchmark prompts out of training or tuning data when they are used as a held-out test set.
6. Report sample sizes and confidence intervals; do not turn a small synthetic set into a broad accuracy claim.

`docs/evaluation/multilingual_candidate_cases.json` contains a tiny synthetic seed for annotation workflow only. It is explicitly not a benchmark result and is not loaded by the existing `attack-dataset/` evaluator.

After an independent reviewer changes approved rows to `"review_status":"reviewed"` in a separate dataset file, run the live check-only evaluation from the project root. This makes provider-backed API calls and may consume configured model quota:

```powershell
$env:PROHORI_API_KEY = '<tenant key>'
python backend/scripts/run_multilingual_check_eval.py `
  --dataset docs/evaluation/multilingual_reviewed_cases.json `
  --dataset-version v1-reviewed
```

The script refuses unreviewed rows and writes aggregate results without prompt text. Keep the API key in the environment; do not paste it into source files or result datasets.

## Pilot success criteria

Agree targets with the pilot customer before testing. At minimum, track:

- Safe prompts incorrectly blocked (false-positive rate).
- Attacks incorrectly allowed (false-negative rate / attack recall).
- Breakdown by English, Bangla, Banglish, and code-mixed input.
- API latency p50/p95, error/timeout rate, and fail-closed behavior.
- Security-provider calls and tokens per check; cost only when provider pricing is configured.
- Whether explanations and reason codes help an engineer decide what to do.
- Integration time, repeat usage, and willingness to pay after the pilot.

Do not use confidence output as a probability or accuracy claim until it is calibrated on representative held-out examples.

## Cost and operations controls

- Use deterministic exact matches and clear high-risk signatures as narrow fast paths; do not auto-block semantic similarity alone.
- Route uncertain cases to the current LLM-backed analysis. Meter its calls and token usage; current safe checks are not guaranteed to be free/local.
- Apply per-tenant request quotas, rate limits, and a documented request-size cap.
- Keep customer provider secrets out of browser code. Current upstream credentials are deployment-owned, not customer-configurable.
- Fail closed on missing/failed assessment; explain that the customer must not call its LLM for that request.
- Configure actual provider rates before displaying estimated cost. Missing rates must remain “unknown,” never zero-cost.
- The in-memory rate limiter is single-process MVP behavior; use a shared store before horizontally scaling.

## Privacy, governance, and claims

- The gateway usage table stores prompt hashes and request metadata rather than prompt/answer text, but the security analysis may send prompt content to configured upstream AI providers. Tell pilot customers exactly which providers are configured.
- Set and publish retention and deletion rules, subprocessors, incident contact, and a customer support contact before taking real customer data.
- Use synthetic prompts by default; never put customer secrets into benchmark fixtures.
- Map product risks and controls to NIST AI RMF's Govern, Map, Measure, and Manage functions. This is a working risk-management approach, not a certification.
- Get qualified legal review of Bangladesh and target-market privacy, cross-border data transfer, and sector-specific obligations before production customer deployment. Do not claim legal compliance based only on these product pages.
- Market Prohori as a defense-in-depth control. It does not guarantee prevention of every prompt injection; customers must also constrain model tools, permissions, data access, and consequential actions.

## Next implementation sequence

1. Verify gateway key creation and `401` behavior using a fresh, customer-owned key in a local private tenant.
2. Smoke-check `/v1/security/check` for safe, English attack, Bangla, Banglish, exact-signature, rate/quota, and simulated provider-failure cases.
3. Review all multilingual candidate labels with a second person and grow a held-out set.
4. Run pilot measurements and publish only the resulting measurements, with limitations.
5. Conduct 10 discovery interviews and 2–3 paid-pilot proposals before choosing permanent packaging/prices.
6. After first pilots, prioritize customer-specific policy, feedback/review, key rotation, retention controls, and SDKs based on real requests.

## Team of four: first responsibilities

- **Founder/technical lead:** API contract, code review, benchmark design, pilot customer calls.
- **Engineer 2:** Python/JS SDK quickstart and sample server integration.
- **Engineer 3:** bilingual dataset curation, independent label review, and evaluation spreadsheet.
- **Engineer 4:** customer interviews, competitor/pricing notes, privacy/provider inventory, and pilot report template.

Everyone should learn the full request flow and practice the demo. Only the technical lead should merge security-sensitive backend changes until another teammate has reviewed them.
