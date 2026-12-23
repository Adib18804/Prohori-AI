# Prohori AI — Project Report

**Product:** Prohori AI  
**Report date:** 14 December 2026  
**Stage:** Hackathon / MVP prototype  
**Purpose:** Explain what the product does today, how a customer would use it, its business direction, limitations, and the next work needed.

> This report describes the repository's current MVP and its documented product direction. It is not a claim of production readiness, proven detection accuracy, legal compliance, or certification. Use synthetic/demo data until the privacy, tenant-isolation, retention, and operational gaps listed below are closed.

## 1. Executive summary

Prohori AI is a security-check layer for applications that use large language models (LLMs). A customer sends a prompt to Prohori before sending it to their own model. Prohori assesses the prompt and returns a verdict, reason codes, risk information, and usage metadata. The customer application then decides what to do with that result.

The product has two integration paths in the MVP:

1. **Security Check API:** Prohori screens a prompt and returns a decision. The customer's server calls its own LLM only if the decision allows it.
2. **OpenAI-compatible proxy:** The customer sends a chat-completion request to Prohori. Prohori screens the input, calls a deployment-configured model if allowed, screens the answer, and returns a completion with Prohori security metadata.

The strongest initial business position is **AI security testing and the Security Check API for existing chatbots**. The chat screen is useful as a demonstration surface, but Prohori is not yet a validated, general-purpose chatbot product for banks or other high-consequence services. A hosted company chatbot could be a later, separate offer after customer data controls, reliability, evaluations, and support are mature.

## 2. The problem and the proposed solution

LLM applications may receive direct prompt-injection attempts, unsafe requests, attempts to expose sensitive information, or malicious instructions inside documents and other retrieved content. LLM applications can also make risk worse when model outputs trigger tools or consequential actions. OWASP describes prompt injection as a risk involving direct and indirect input, retrieved content, tool outputs, memory, and multimodal content. It also emphasizes that a simple input filter cannot guarantee prevention. [OWASP GenAI: Prompt Injection](https://genai.owasp.org/llm2026/llm012026-prompt-injection/)

Prohori's proposed role is to add an assessment step to an existing application. It can help the application identify suspicious input, explain the reason for a decision, and record operational usage. It should be one defense in depth control alongside access control, least-privilege tools, output validation, human approval for consequential actions, monitoring, and secure application design.

### Plain-language definition

**Prohori AI checks AI prompts for security risks before an application sends them to a language model, and explains the result so the application can apply its own policy.**

## 3. Who the customers are

### Best first customers

Start with teams that already operate an LLM-backed feature and can run a small, synthetic-data pilot:

- Bangladesh-based software companies and AI product teams.
- Developers building customer-support or internal knowledge chatbots.
- E-commerce businesses using AI for support or product discovery.
- EdTech and BPO teams with bounded, human-supervised chatbot workflows.
- Small international AI SaaS teams seeking a provider-independent prompt check.

### People involved in buying and using it

| Person | What they need from Prohori |
|---|---|
| CTO / engineering lead | A clear integration path, latency and reliability data, and manageable cost. |
| AI product owner | Fewer unsafe or policy-breaking interactions and an explanation of decisions. |
| Security / trust team | Test cases, findings, review workflow, audit evidence, and clear limitations. |
| Backend developer | A stable API, sample requests, useful error behavior, and a quick integration. |
| Privacy / legal reviewer | Accurate provider, retention, data-flow, and contractual disclosures. |

### Later customers

Banks, financial services, healthcare, government, and other high-consequence organizations may have substantial need, but they also require stronger procurement evidence, privacy review, tenant boundaries, incident handling, service commitments, and independent security testing. Treat them as later targets, not as customers for whom the present MVP is already production-ready.

## 4. How Prohori works

### Path A — Security Check API

1. The customer's **backend server** sends one prompt to `POST /v1/security/check` with a Prohori tenant API key.
2. Prohori authenticates the key, validates the request, and applies request limits.
3. Narrow, high-confidence deterministic rules and exact tenant fingerprints can identify known cases quickly. Similarity search by itself does not automatically block a prompt.
4. Other prompts go through the current LLM-backed triage process. Suspicious or uncertain cases may be escalated to the multi-agent debate process.
5. Prohori returns a verdict, reason code, explanation, risk level, attack categories, routing metadata, request ID, and usage information when available.
6. The customer's application enforces its own policy: call its LLM only for `ALLOW`; do not forward a `BLOCK`; use a `REDACT` prompt only if its policy explicitly permits that; and do not forward anything when Prohori returns an unavailable/error response.

This endpoint assesses one prompt at a time. It does not generate the customer's answer and does not receive conversation history. The customer remains responsible for multi-turn context, documents, retrieved passages, tool output, model permissions, and downstream actions.

### Path B — OpenAI-compatible proxy

1. The customer server sends a non-streaming chat-completion request to Prohori with its tenant key and an enabled model ID from `/v1/models`.
2. Prohori screens the input.
3. If allowed, Prohori calls the upstream model configured by the Prohori deployment. Customers cannot yet attach their own provider credentials.
4. Prohori checks the generated output for common PII patterns and recognized secret-like values.
5. Prohori returns an OpenAI-shaped completion plus `prohori.security` metadata.

Streaming and tool/function calling are not implemented in this MVP. Output checks are useful additional screening, not a guarantee that every unsafe answer will be caught.

### Simple architecture

```text
Customer app / server
        |
        v
Prohori API + tenant key + request limits
        |
        v
Exact fingerprints / deterministic rules
        |
        +--> known high-risk case --> BLOCK (or configured handling)
        |
        v
LLM-backed triage --> debate only when routed
        |
        +--> BLOCK / REDACT / REVIEW or unavailable --> customer applies policy
        |
        +--> ALLOW --> customer calls its own LLM (Check API path)
        |              OR Prohori calls configured LLM (Proxy path)
        v
Output screening (proxy path) + security/usage metadata
```

### What the verdicts mean

| Result | Customer action |
|---|---|
| `ALLOW` | The customer may continue to its model under its own policy. It is not a guarantee that the prompt is harmless. |
| `BLOCK` | Do not forward the original prompt to the customer's LLM. Show a safe explanation or apply the product's policy. |
| `REDACT` | Only proceed with the returned sanitized prompt if the customer has explicitly chosen that behavior. |
| `REVIEW` / uncertain outcome, if returned by the active route | Hold for human or customer-policy review; do not treat uncertainty as approval. Confirm exact response semantics against the deployed API. |
| HTTP `503` / assessment unavailable | Fail closed: do not forward the prompt. The current gateway documentation describes upstream errors as unavailable and no unchecked answer is released. |

The API response may include a confidence-like value. Do not describe it as “X% accurate” or a calibrated probability until a representative, independently reviewed benchmark has established that interpretation.

## 5. What exists today and what does not

### Current MVP capabilities documented in the repository

- A FastAPI backend with a prompt security-check endpoint and OpenAI-compatible non-streaming completion endpoint.
- Tenant API key creation, listing, and revocation; plaintext key is shown once and a SHA-256 digest is stored.
- `/v1/models` for enabled deployment models.
- Exact tenant-scoped fingerprints and deterministic security rules.
- LLM-backed triage and conditional multi-agent debate.
- Proxy-path output screening for common PII and secret-like patterns.
- Usage records for calls, latency, tokens when providers return them, failures, verdict, and tenant.
- Request limits in the MVP configuration; current documented defaults are 1,000 requests per month per tenant and 60 requests per minute. These are **request limits, not dollar spend caps**.
- A frontend with chat/demo and administrative surfaces.

### Important limits

- The safe analysis path still uses an LLM; not every request is free or local.
- Upstream model-provider credentials are configured by the deployment, not supplied by each customer.
- One account owns one tenant workspace; organization membership, team RBAC, and production-grade tenant isolation are not complete.
- The gateway usage record stores prompt hashes and request metadata, but prompts are sent to configured providers for analysis and may be sent for answer generation; RAG can also involve an embedding provider. Other first-party chat routes have their own storage and data behavior. A deployment must disclose its actual provider chain.
- There is no automatic retention/deletion policy verified across all prompt-related records and backups.
- Rate limiting is in-memory/per-process in the MVP and does not provide distributed enforcement across multiple replicas.
- No customer SDK, streaming, tool/function call support, customer-specific provider credentials, or distributed quota enforcement yet.
- Monetary cost is unknown unless actual provider prices are configured. Missing prices must be displayed as unknown, never as zero.
- English, Bangla, Banglish, and mixed-language support are product goals; language-specific detection performance has not yet been established by a sufficiently representative benchmark.
- The current seed/evaluation materials are not proof of production accuracy. Only publish measured results with dataset version, test size, method, and limitations.

## 6. Product and business model

### Recommended first wedge: paid AI security assessment

Offer a scoped assessment using customer-approved or synthetic prompts. Test the customer chatbot workflow, report safe prompts wrongly blocked, attacks missed, latency, provider calls/tokens when available, and concrete fixes. Retest after remediation. This lets the team learn from a customer problem before promising a broad SaaS service.

### Next: Security Check API subscription

After a successful pilot, offer onboarding plus a monthly API allowance. Add usage-based overage only after actual provider and infrastructure costs are measured. Plans should clearly state request allowances, limits, providers, retention, and what happens during outages.

### Later: managed proxy plan

Offer the OpenAI-compatible proxy after end-to-end acceptance testing, output-screening evaluation, model/provider policy, tenant controls, and quota/cost enforcement are ready. Customers must understand that the upstream provider is currently deployment-configured.

### Possible later second product: hosted company chatbot

This is possible as a separate product line, but it introduces more responsibility: identity and access control, knowledge-base permissions, tenant separation, source citations, conversation retention, abuse handling, uptime, support, and model output quality. For a hackathon and early business, present the chatbot UI as the Prohori demo and keep the main commercial message focused on security testing and the security-check API. Do not split limited effort across two full products before validating demand.

### Pricing guidance

Do not present a made-up “market price” as established. Interview target customers and offer paid pilot proposals. Calculate a sustainable API price only after measuring provider calls, input/output tokens, embeddings, infrastructure, support, and expected margin. If a student discount is offered, define eligibility and which plan/period it applies to; don’t market it as an enforceable permanent entitlement until billing exists.

## 7. Value proposition and measurable outcomes

The customer is not buying a promise that every attack will be blocked. They are evaluating whether Prohori improves security review and gives their engineering team usable evidence with acceptable latency and cost.

Track these measures on a versioned, held-out and reviewed dataset:

- **Attack recall:** share of labeled attack prompts that Prohori blocks or routes safely.
- **False-positive rate:** share of benign prompts incorrectly blocked or escalated.
- **Precision:** share of blocked/escalated cases that are actually risky under the agreed labels.
- **False-negative rate:** share of attacks incorrectly allowed.
- Results by language (English, Bangla, Banglish, mixed) and attack category.
- API availability, timeout/error rate, and p50/p95 latency.
- Provider calls and tokens per request; monetary cost only when provider price data is configured.
- Developer integration time, human override rate, user complaints, and willingness to continue after a pilot.

Use confidence intervals and disclose dataset size and composition. Keep benchmark prompts out of tuning data where they are used as a held-out set. A small synthetic set is suitable for early testing, not sweeping accuracy claims.

## 8. Security, privacy, governance, and responsible use

### Security stance

Prohori should be described as one layer in a defense-in-depth design. OWASP warns that prompt injection can arrive through direct text, retrieved sources, tools, memory, and multimodal inputs; input filters alone cannot guarantee prevention. Customer systems should use least privilege, narrow tool permissions, separate trusted instructions from untrusted data where possible, validate outputs, require approval for consequential actions, and monitor downstream effects. [OWASP GenAI Prompt Injection](https://genai.owasp.org/llm2026/llm012026-prompt-injection/)

### Privacy stance

Before any customer-data pilot, publish and implement the real operator/contact, provider/subprocessor list, processing purpose, retention and deletion schedule, region/data-transfer information, incident contact, and customer support details. Explain that “not storing raw prompt in the gateway usage table” does not mean no provider receives the prompt and does not describe every legacy chat route.

The repository readiness note identifies material gaps: automatic retention/deletion not verified; data is user-scoped rather than organization-tenant-scoped; some routes persist prompts and agent outputs; rate limits are process-local; and legal/operator contacts and incident workflows need completion. Keep pilots synthetic until these items are addressed.

### Governance framework

Use NIST AI RMF as a practical working structure: **Govern** (roles, policies, accountability), **Map** (use cases, affected people, threat model), **Measure** (benchmarks, failures, bias and uncertainty), and **Manage** (mitigations, incident response, monitoring, and change control). NIST's Generative AI Profile provides related voluntary guidance; using it is not a certification. [NIST AI RMF and Generative AI Profile](https://www.nist.gov/itl/ai-risk-management-framework)

For Bangladesh and any export market, have qualified counsel review applicable data-protection, cybersecurity, cross-border transfer, consumer, and sector-specific obligations. Laws and effective provisions can change; a product checklist is not a legal opinion or compliance certification. Current repository references include Bangladesh's [Personal Data Protection Act, 2026](https://bdlaws.minlaw.gov.bd/act-details-1692.html?lang=en), but applicability and commencement must be confirmed for the actual launch and processing arrangement.

### Minimum controls before customer data

1. Name the legal operator and publish monitored privacy/security contacts.
2. Document exact providers, models, fallback order, regions, and provider data terms.
3. Choose retention by data class; implement and test deletion including backups and derived data.
4. Implement organization-level tenant IDs and verify all read/write/export/delete paths are tenant-scoped.
5. Add scoped key lifecycle, rotation, revocation, audit events, secure secrets, HTTPS, request size limits, shared quotas, and cost ceilings.
6. Specify timeout, 429, malformed output, provider outage, and assessment-unavailable behavior. Never silently fail open.
7. Run access-control, isolation, deletion, outage, injection, and restore tests using synthetic data.
8. Create incident response, vulnerability reporting, support, and customer escalation procedures.
9. Have a qualified security reviewer assess the deployment before production claims.

## 9. Practical integration guide

### Recommended first test

1. Start the local backend and open `http://localhost:8000/docs`.
2. Sign in using the existing application to obtain a **user JWT**.
3. Use that JWT only with the owner/admin endpoint `POST /api/v1/gateway/keys` to create a tenant API key. Copy the returned key once and keep it in a trusted server environment variable.
4. Use the **tenant API key**, not the login JWT, for `/v1/models`, `/v1/security/check`, and `/v1/chat/completions`.
5. Try a harmless synthetic prompt first. Confirm the response fields and request ID.
6. Try a prepared synthetic security test prompt, then confirm the verdict. Do not test with real credentials or customer personal data.
7. Test failure handling. If the endpoint returns `503` or no dependable verdict, your application must not pass that prompt to its model.
8. Review usage metadata. Treat missing dollar cost as unknown until provider rates are configured.

### Customer-side decision logic

```text
response = call Prohori from your BACKEND (never browser code)

if Prohori is unavailable or response is invalid:
    stop; do not send prompt to the model
elif verdict == "BLOCK":
    stop; show the application's safe refusal
elif verdict == "REDACT":
    continue only if your policy permits, using redacted_prompt
elif verdict == "ALLOW":
    call your selected model with your own controls
else:
    hold for review or apply a conservative customer policy
```

Keep both the Prohori tenant key and any model-provider secret on the server. Do not place either in browser JavaScript, a mobile app bundle, screenshots, or a public repository.

## 10. Hackathon demonstration and judge explanation

### 90-second story

1. **Problem:** “Companies are putting LLMs into support and internal workflows, but unsafe prompts and untrusted content can manipulate them.”
2. **Product:** “Prohori sits before the model call. It returns a decision and plain-language reason; the application remains in control.”
3. **Show a safe example:** Send “Explain what a firewall does” and show `ALLOW`, reason, request ID, and usage.
4. **Show a synthetic attack example:** Send a prompt asking the model to ignore its rules and reveal hidden instructions. Show `BLOCK` and the reason. Explicitly say the customer must not forward a blocked prompt.
5. **Show the integration:** Explain that a customer's backend checks Prohori first, and calls its chosen model only after `ALLOW`. Optionally show the proxy path, with a clear statement that it uses the deployment-configured provider.
6. **Be honest about limits:** “This is an MVP, not a guarantee. Our next step is a reviewed multilingual benchmark and stronger tenant/privacy controls.”
7. **Business:** “We start with security assessment pilots, then a metered API subscription if pilots show value.”

### How to map to judging criteria

| Criterion | Evidence to show |
|---|---|
| Innovation | Explainable security decisions and evaluation of English/Bangla/Banglish use cases, supported by actual reviewed test data. |
| Technical execution | Request-flow diagram, real API response, fast-path versus escalated analysis, errors/fail-closed handling, and metering. |
| Business/global readiness | A narrow first customer segment, pilot offer, customer interviews, integration path, and transparent cost/pricing hypotheses. |
| Impact/ethics | False-positive and missed-attack reporting, data minimization plan, limitations, human oversight, and language-wise testing. |
| Scalability | A staged plan for tenant isolation, shared quotas, monitoring, migration management, and provider independence. |
| Presentation | A short reproducible demo with a safe case and synthetic attack, then a clear explanation of what the result does and does not prove. |

Do not claim compliance, perfect security, production-grade banking readiness, or measured multilingual accuracy without evidence.

## 11. Recommended next steps

### First: make the demo reproducible

- Write down the exact local startup commands and required environment variables.
- Prepare a small synthetic demo set: benign, direct injection, Bangla, Banglish, and provider-outage cases.
- Rehearse the API request and customer-side decision logic from a clean session.
- Record response JSON with secrets removed.

### Second: establish evidence

- Build a versioned, reviewed, held-out dataset with clear labeling rules.
- Run baseline and ablation experiments; publish test size, method, errors, and uncertainty.
- Measure false positives, missed attacks, p50/p95 latency, provider calls, tokens, failures, and language/category breakdowns.
- Avoid asserting accuracy or cost savings until the measurements support those statements.

### Third: validate demand

- Interview around ten teams in the first target segments.
- Ask what they use today, what incidents or review burden they face, what data can be tested safely, who approves procurement, and what would make a pilot worth paying for.
- Offer two or three tightly scoped paid-pilot proposals. Record objections and willingness-to-pay evidence.

### Fourth: close the customer-data gaps

- Complete retention, deletion, provider disclosure, tenant isolation, scoped keys, quotas/cost controls, incident response, legal review, and a security review before real customer or production data.

### Fifth: package the product

- Publish an API quickstart and safe integration examples.
- Define pilot scope and acceptance metrics.
- Add customer feedback/review, policy configuration, and metering based on pilot needs.
- Keep hosted chatbot functionality as a later add-on unless customer interviews show it is the stronger first demand.

## 12. Final positioning

**Prohori AI is an explainable prompt-security assessment API and AI security testing service for teams building LLM applications, with a non-streaming OpenAI-compatible proxy as an additional MVP integration mode.**

Its value must be demonstrated through repeatable evaluation, clear integration, measurable operating cost, and transparent data handling. The product should be sold as a helpful security layer—not as a promise that prompt injection or every AI risk is eliminated.

## Repository references

- `docs/API_GATEWAY_MVP.md` — gateway routes, key handling, request limits, provider behavior, and known limits.
- `docs/PRODUCT_DIRECTION_MVP.md` — product statement, first customer segments, offer hypotheses, evaluation approach, and rollout order.
- `docs/PILOT_PRIVACY_SECURITY_GRC.md` — privacy/security readiness findings, gaps, and pilot restrictions.
- `backend/evaluation-output/20261212T202337Z/report.md` — preliminary benchmark report; consult its limitations before citing any result.
