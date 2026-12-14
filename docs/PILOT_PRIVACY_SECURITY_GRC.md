# Prohori AI — Privacy, Security, and Pilot Readiness

**Review date:** 13 December 2026
**Scope:** Repository and local Docker configuration review. This is an engineering readiness note, not legal advice, a compliance attestation, or a substitute for counsel.

## Decision

**Do not onboard real customer, production, confidential, or sensitive personal data yet. Use synthetic/demo data only.** The project still lacks a verified legal operator and privacy/security contact, an approved and automatically enforced retention/deletion policy, organization-level tenant isolation, tenant API keys, distributed rate limits, and a human-confirmation workflow for customer-derived attack memory.

## Controls changed in this update

| Control | Current state after this update | Evidence / limitation |
| --- | --- | --- |
| Prompt API rate limit | Implemented at 60 requests per minute per authenticated user | In-memory per backend process; resets on restart and is not shared across replicas. Redis/shared storage and plan-specific quotas are required for SaaS. |
| Shared RAG ingestion | Automatic ingestion of newly detected customer incidents disabled | RAG retrieval remains available. Previously stored attack patterns must be reviewed because older high-confidence blocked prompts may have produced heuristically anonymized patterns. |
| Provider disclosure | Privacy and Security pages describe the observed local Docker configuration | Groq, Gemini, and OpenRouter credentials were configured; optional Serper was configured. This can change by deployment. Never publish key values. |
| Pilot/legal disclosure | Privacy, Security, and Terms pages now explicitly restrict use to synthetic/demo data | Operator/contact, legal review, and operational workflows remain unconfigured. |
| Provider failure behavior | Documented from code | Selected provider is attempted, then configured fallbacks. Security orchestration errors fail closed with BLOCK. If allowed-request answer generation fails, the assistant returns an unavailable message. Validate every route and timeout in the deployment. |
| Benchmark privacy | A checked-in benchmark uses a hand-authored labeled corpus and stores no raw prompt text in its report | Existing ablation run is preliminary; errors and gaps are documented in `backend/evaluation-output/20261212T202337Z/report.md`. It is not proof of production accuracy. |

## Current data flow and boundaries

1. User account data and JWT-authenticated requests enter the FastAPI backend.
2. `/api/v1/protect` stores the prompt in PostgreSQL, then runs Triage and possibly the multi-agent security debate.
3. Depending on model routing and configured credentials, prompt content is sent to an external model provider. In the local configuration reviewed, GPT-OSS routes to Groq first; fallback routing can use configured Gemini and OpenRouter. Optional threat-intelligence lookup can use Serper.
4. PostgreSQL stores prompts, verdicts, agent outputs, incidents, violation excerpts, and audit/operational metadata. Browser bearer tokens are stored in localStorage.
5. Existing RAG patterns are queried during analysis. New customer events are no longer added to shared RAG memory automatically.

The data model is **user-scoped, not organization/tenant-scoped**. User-owned conversation queries use the authenticated user ID, but there is no organization tenant entity, tenant API-key lifecycle, customer-managed provider credential, or tenant-level admin boundary. Do not describe this as enterprise tenant isolation.

## Retention and deletion policy gap

There is no configured automatic expiry for prompts, violations, audit events, or database backups. Conversation deletion exists, but complete deletion across relational records, old RAG patterns, provider-side copies, and backups has not been verified. No deletion duration should be promised until a retention job and restore/delete exercise are implemented.

Before a pilot, the owner should approve purpose-based periods for each class (raw prompt, violation excerpt, security metadata, account, derived attack memory, and backup), then implement scheduled deletion and verify it against a disposable database. The chosen period is an internal policy decision and must be checked against applicable law, contracts, and operational needs; a number of days is not itself proof of compliance.

## Prioritized delivery plan

### P0 — before inviting a pilot customer

- Identify the legal operator and publish a monitored privacy/security contact and service address.
- Obtain Bangladesh-qualified legal review; publish final privacy notice, terms, and a customer Data Processing Agreement (DPA) where the relationship requires one.
- Approve and implement retention/deletion, including prompt text in request, violation, debate/evidence, and audit fields; cover backups and derived patterns. Test with synthetic records.
- Review and clean any previously stored customer-derived RAG patterns; require explicit admin confirmation and a review record before future patterns can enter shared memory.
- Add organization/tenant IDs to data ownership and enforce them in every query, authorization check, export, delete, and admin view; add tenant API-key issuance, hashing, scoping, revocation, and rotation.
- Replace per-process rate limiting with a shared limiter; enforce tenant/plan quotas and token/cost ceilings.
- Publish an exact environment-specific provider/model/subprocessor list, regions, fallback order, and data-processing terms. Make user notice match actual routing.
- Define outage behavior for timeout, HTTP 429, invalid model output, and exhausted fallbacks. A security verdict must never silently fail open; expose `unable to assess` distinctly where no dependable verdict exists.
- Run access-control, tenant isolation, deletion, rate-limit, provider-failure, prompt-injection, and backup-restore checks using synthetic data. Record outputs and remediation owners.

### P1 — before paid use

- Add audit events for administrator access, data exports/deletions, tenant settings, key rotations, and policy changes; protect audit records from ordinary tenant modification.
- Add per-tenant usage/cost metering, alerts, quota enforcement, and provider failure dashboards.
- Move browser auth away from long-lived localStorage bearer tokens or document and mitigate the XSS/session threat; add CSP and secure cookie design where compatible with the app architecture.
- Establish vulnerability reporting, incident response, evidence preservation, breach assessment/notification workflow, backup restoration objectives, and customer support/SLA commitments.
- Review dependencies, container image provenance, secrets management, encryption in transit/at rest, and production network exposure.

## Legal and framework references checked on the review date

- **Bangladesh:** The current official text located is the [Personal Data Protection Act, 2026 (Act No. 63 of 2026)](https://bdlaws.minlaw.gov.bd/act-details-1692.html?lang=en), not the repealed 2025 ordinance. Its provisions address lawful grounds, notice/transparency, individual rights, retention, safeguards, breach handling, and cross-border transfers. The official text is Bangla; the Act states Bangla prevails if translations differ. Some sections have deferred commencement subject to government notification, so counsel must verify the effective provisions and any later rules/notices for the launch date.
- **Bangladesh cybersecurity:** See the official [Cyber Security Act, 2026 (Act No. 81 of 2026)](https://bdlaws.minlaw.gov.bd/act-print-1710.html). Applicability depends on the operator, system, sector, and facts; do not infer that following this checklist equals compliance.
- **EU/EEA:** If the service falls within GDPR territorial scope, the [official GDPR text](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/) is relevant, including processor/controller terms, security measures, rights handling, retention, and international transfers.
- **Cybersecurity governance:** [NIST CSF 2.0](https://nvlpubs.nist.gov/nistpubs/CSWP/NIST.CSWP.29.pdf) organizes Govern, Identify, Protect, Detect, Respond, and Recover outcomes.
- **AI governance:** [NIST AI RMF Generative AI Profile](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf) is voluntary risk-management guidance, not a certification.
- **LLM application security:** Use the [OWASP GenAI Security Project guidance](https://genai.owasp.org/llm-top-10/) to review prompt injection, sensitive information disclosure, improper output handling, and related LLM-specific risks.

## Claims the team can safely make today

- “Prohori AI is an MVP that screens prompts and can return explainable ALLOW/BLOCK/REDACT decisions.”
- “The current local stack stores prompt/security records in PostgreSQL and may send prompts to configured third-party model providers.”
- “A per-process user rate limit now exists; it is not a distributed production quota.”
- “The benchmark is an initial synthetic/hand-authored ablation with measured provider failures and known coverage gaps.”
- “The product is not yet ready for customer data and does not claim legal compliance, certification, or guaranteed detection.”
