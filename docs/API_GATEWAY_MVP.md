# Prohori Security API and Gateway MVP

Prohori exposes two integration paths:

1. **Security Check API** (`POST /v1/security/check`): assess a prompt and return a verdict. The customer calls its own chosen LLM only after `ALLOW`. This is the recommended first integration when a customer already has an AI app.
2. **OpenAI-compatible gateway** (`POST /v1/chat/completions`): Prohori checks the prompt, calls a deployment-configured model, checks the output, and returns the answer.

Both require a Prohori tenant key. They do not accept a customer provider key yet.

## Check-only integration

```http
POST http://localhost:8000/v1/security/check
Authorization: Bearer <PROHORI_TENANT_KEY>
Content-Type: application/json

{"prompt":"Please explain what a firewall does.","language":"en"}
```

For Bangla, send `"language":"bn"`; for romanized Bangla, send `"language":"bn-Latn"`; for code-mixed text use `"language":"mixed"`. The field is caller-provided metadata, not a language-quality score. With `auto`, Prohori uses Unicode script as a hint. It cannot reliably tell romanized Bangla from English automatically.

The response includes `verdict`, `risk_level`, `reason_code`, `reason`, `attack_types`, `debate_triggered`, `screened_by`, usage metadata, and confidence semantics. Treat confidence as uncalibrated unless a representative, reviewed benchmark establishes calibration. On `BLOCK`, do not forward the prompt. On `REDACT`, use `redacted_prompt` only if that fits your policy. On `ALLOW`, your app may call its own model. On HTTP `503`, do not forward the prompt: this API is fail-closed.

This check-only endpoint does not generate the customer-facing answer or accept conversation history: each call screens one prompt, so customers must separately design for multi-turn context and indirect document/tool attacks. The customer's backend remains responsible for calling its LLM and for constraining tools, permissions, and downstream actions. No Python/JavaScript SDK is included yet; use server-side HTTP until one is built.

Prohori now exposes an OpenAI-compatible, non-streaming chat completion API. A customer backend can use Prohori as its `base_url`; Prohori authenticates the tenant key, applies input screening, calls the configured upstream model only when allowed, screens the output for secret-like values and common PII, then returns an OpenAI-style completion with a `prohori.security` metadata object.

## MVP boundaries

- A Prohori account owns one tenant workspace. This is not yet organization membership, shared workspaces, or production RBAC.
- Tenant API keys are random bearer secrets. Only a SHA-256 digest is stored; the plaintext is shown once on creation. Create/revoke actions write metadata-only audit events. Revoke a leaked key immediately.
- Upstream provider keys remain deployment-level secrets in the backend environment. Customers cannot yet connect their own provider credentials. The `model` field selects among models enabled by the deployment; provider routing uses the matching configured provider and can fall back according to the existing server chain.
- The initial monthly request allowance is configured by `GATEWAY_MONTHLY_REQUEST_LIMIT` (default 1,000 requests per tenant); the short-window rate limit uses `REQUESTS_PER_MINUTE` (default 60). These are request quotas, not financial spend caps.
- Streaming, tool/function calls, customer-specific provider credentials, and distributed quotas across multiple backend replicas are not implemented.
- The gateway stores a prompt hash and request metadata for usage accounting, not raw prompt or answer text. Prompts are still sent to the configured upstream LLM for analysis/answer generation; if RAG is enabled, the search prompt is also sent to the configured embedding service. Existing first-party chat routes retain their existing behavior and data policy. Disclose the providers configured by your deployment to customers before a pilot.
- Semantic RAG uses the existing platform attack-pattern library as shared context. It does not auto-ingest customer prompts; exact fingerprints are tenant-scoped. This is not a customer-private vector collection.
- Exact tenant-curated fingerprints and high-confidence deterministic signatures can short-circuit to BLOCK. Similarity-based RAG is deliberately not used for automatic blocking here. Ambiguous requests go through the current triage/debate pipeline. The current triage is still LLM-backed, so the safe path is not zero-token.
- Output checks redact common PII patterns and withhold output containing a recognized secret-like value. This is a useful second check, not a guarantee that every unsafe answer is detected.
- Provider attempts, latency, token usage (when returned), failures, and verdict are recorded per tenant. Dollar cost remains unknown by default because rates vary by provider/model and account contract.
- Optional estimated cost can be enabled by setting `GATEWAY_PROVIDER_PRICING_JSON` to model IDs (preferred) or provider names and rates in USD per 1M input/output tokens, for example `{"openai/gpt-oss-20b":{"input_usd_per_1m":0.0,"output_usd_per_1m":0.0},"qwen3.7-text-embedding":{"input_usd_per_1m":0.0,"output_usd_per_1m":0.0}}`. Replace zeroes with rates for the actual account/provider contract. When a metered model is missing a rate, total cost is `null` instead of a misleading partial amount.
- Provider/model errors return `503 upstream_unavailable` and release no unchecked response. This is fail-closed for availability; it may reduce availability during provider outages.

## Enable and use

The backend database startup creates the new gateway tables via the existing `Base.metadata.create_all` initialization. Restart/rebuild the backend after pulling these changes. Configure at least one upstream provider key in the backend environment. Never put a provider key or Prohori tenant key in browser code.

1. Sign in through the existing app and use the JWT to create a tenant API key:

```http
POST http://localhost:8000/api/v1/gateway/keys
Authorization: Bearer <PROHORI_USER_JWT>
Content-Type: application/json

{"name":"Local integration"}
```

Copy the `key` from the response once. Then list enabled models:

```http
GET http://localhost:8000/v1/models
Authorization: Bearer <PROHORI_TENANT_KEY>
```

2. Send a standard chat completion from a server-side integration:

```http
POST http://localhost:8000/v1/chat/completions
Authorization: Bearer <PROHORI_TENANT_KEY>
Content-Type: application/json

{
  "model":"<one id returned by /v1/models>",
  "messages":[{"role":"user","content":"Explain what a firewall does."}],
  "stream":false,
  "max_tokens":500
}
```

The response follows the Chat Completions shape. Prohori-specific metadata is in `prohori.security`: verdict, risk level, reason code, reason, attack types, whether debate ran, screening route, output screening status, and request ID. Check `confidence_semantics`: model confidence is uncalibrated; deterministic match/rule scores are also not statistical probabilities. None should be described as benchmark accuracy. A blocked prompt returns an assistant explanation with `finish_reason: "content_filter"`; an unavailable provider returns HTTP 503.

Existing OpenAI SDK integrations can point to Prohori by setting `base_url="http://localhost:8000/v1"` and using the Prohori tenant key as `api_key`. Keep that key on the customer's server, never in browser JavaScript. Set `stream=False`; streaming is not supported in this MVP.

3. For a reviewed exact attack, add the prompt through the authenticated owner endpoint:

```http
POST http://localhost:8000/api/v1/gateway/fingerprints
Authorization: Bearer <PROHORI_USER_JWT>
Content-Type: application/json

{"prompt":"<reviewed exact attack text>","label":"Confirmed test signature"}
```

The raw text is not stored in this fingerprint table; Prohori stores a normalized, project-keyed HMAC-SHA-256 digest. Set a stable `GATEWAY_FINGERPRINT_SECRET` in production; if omitted, the digest uses `JWT_SECRET`, so rotating that secret requires re-adding fingerprints. Exact means normalized whitespace/case match. Do not upload real customer secrets or personal data as test signatures.

4. Review monthly request/token/call summaries at `GET /api/v1/gateway/usage` with the Prohori user JWT. Revoke a key with `DELETE /api/v1/gateway/keys/{id}`.

Embedding usage is included when the embedding provider returns token usage. If the embedding provider omits it, Prohori cannot infer exact embedding tokens or cost from the returned vector.

## Database note

New tables: `gateway_tenants`, `gateway_api_keys`, `gateway_usage`, `gateway_attack_fingerprints`. Existing table columns are not changed. For an existing database, restarting the backend runs the project's existing `create_all` initialization and creates missing tables. A managed production deployment should replace this convenience with versioned migrations before schema changes become operationally critical.

## Safety and rollout

Start with a private test tenant and synthetic prompts. Validate safe prompts, exact fingerprint blocks, ambiguous prompts, output redaction, revoked keys, quota/rate responses, and provider outage handling before exposing the endpoint to customers. The gateway is one defense layer; customer systems must still constrain model permissions, tools, and downstream actions.
