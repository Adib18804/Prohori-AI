import LegalPageLayout, { BulletList, LegalSection } from '@/components/legal/LegalPageLayout';

export default function SecurityOverview() {
  return (
    <LegalPageLayout
      eyebrow="Trust & security"
      title="Security Overview"
      summary="A code-based view of Prohori AI's current controls, operational boundaries, and the work required before a real customer-data pilot."
    >
      <LegalSection title="Pilot readiness">
        <p className="font-semibold text-rose-800">Prohori AI is a development MVP. Use synthetic/demo data only; no independent penetration test, security audit, or certification has been completed.</p>
        <p>Production controls such as tenant-level API keys, distributed limits, an approved retention/deletion job, and a monitored incident/security contact are not ready. This page is a factual project disclosure, not a promise that the service is secure or compliant.</p>
      </LegalSection>

      <LegalSection title="1. Request security workflow">
        <p>Authenticated prompts reach the FastAPI `/api/v1/protect` endpoint. The orchestrator runs triage and may run the adversarial debate, then saves the prompt and security results in PostgreSQL. ALLOW/REDACT requests can be forwarded to the configured protected model. If the security orchestrator itself fails, it returns a conservative BLOCK response. Model-provider routing attempts the selected provider and then configured fallbacks; if generation fails after a request is allowed, the assistant returns an unavailable message.</p>
        <p>These are application behaviors, not a guarantee that every provider failure or attack is detected. Users should not treat the verdict as a substitute for their own application authorization and security controls.</p>
      </LegalSection>

      <LegalSection title="2. Accounts, authorization, and rate limits">
        <BulletList items={[
          'The API verifies JWT access tokens and checks active account status. The frontend stores its bearer token in localStorage, so browser compromise can expose a session.',
          'Administrative routes check admin/super-admin roles. Chat/session endpoints scope conversation access to the authenticated user.',
          'The current data model is user-scoped, not organization/tenant-scoped. There are no customer tenant API keys or tenant-specific admin boundaries.',
          'The protected prompt endpoint now applies a per-user, 60-requests-per-minute in-memory limit and returns HTTP 429 with Retry-After when exceeded. Limits reset on backend restart and are not shared across replicas; a real SaaS needs a shared Redis/distributed limiter and per-plan quotas.',
          'Passwords are stored as password hashes, not plaintext. Keep signing secrets and provider keys outside Git and rotate any exposed keys.',
        ]} />
      </LegalSection>

      <LegalSection title="3. Records, audit, and attack memory">
        <p>PostgreSQL stores prompts, verdicts, debate data, violations, and audit events. Security records may contain prompt text or excerpts. The admin interface supports threat review and warning/ban actions; an independently verified, immutable audit trail is not claimed.</p>
        <p>Automatic ingestion of new customer events into shared attack memory has been disabled. Previously stored patterns may have been generated from high-confidence BLOCK outcomes without human confirmation, and heuristic redaction can miss identifying text. Use curated synthetic/research patterns only until an administrator confirmation, consent, and deletion workflow is implemented.</p>
      </LegalSection>

      <LegalSection title="4. Providers and failure behavior">
        <p>The local Docker environment has credentials configured for Groq, Gemini, OpenRouter, and optional Serper. API keys for Qwen, Nova, Mistral, OpenAI, and Anthropic were not configured in that environment at the time of review. Actual provider routing can change with deployment configuration. Prompts are sent to the model provider selected by routing, and fallbacks may receive the same prompt after a failure.</p>
        <p>Provider calls have client timeouts and the factory tries configured fallbacks. If security analysis still fails, the orchestrator fails closed with BLOCK. Provider health, 429/outage behavior, and whether every fallback is operational must be tested against each deployment before a pilot.</p>
      </LegalSection>

      <LegalSection title="5. Vulnerability reporting and incident response">
        <p>A verified monitored security contact, incident-response rota, breach playbook, notification workflow, and customer SLA have not been configured. Before onboarding customers, publish a private reporting channel, define triage/severity/containment steps, preserve evidence safely, and obtain jurisdiction-specific advice on notification obligations.</p>
      </LegalSection>

      <LegalSection title="6. Framework alignment and current evidence">
        <p>Use the <a className="font-semibold text-indigo-700 underline" href="https://www.nist.gov/cyberframework" target="_blank" rel="noreferrer">NIST Cybersecurity Framework 2.0</a> to organize governance, asset/risk identification, protection, detection, response, and recovery. Use the <a className="font-semibold text-indigo-700 underline" href="https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf" target="_blank" rel="noreferrer">NIST AI RMF Generative AI Profile</a> and <a className="font-semibold text-indigo-700 underline" href="https://genai.owasp.org/llm-top-10/" target="_blank" rel="noreferrer">OWASP GenAI/LLM application guidance</a> as risk references, not certifications.</p>
        <p>The repository contains a reproducible ablation run over a hand-authored labeled prompt corpus, with no raw prompt text in its report. It is preliminary evidence, not a production accuracy guarantee: the recorded run had model/provider errors, a small selected sample, no REDACT examples, no Bangla/mixed-language evaluation, and no RAG evaluation. See the checked-in evaluation report before making performance claims.</p>
      </LegalSection>

      <LegalSection title="7. Required before real customer data">
        <BulletList items={[
          'Name the legal operator; publish privacy/security contacts and reviewed Privacy, Terms, and Data Processing Agreement.',
          'Approve and implement retention/deletion for prompts, logs, derived memory, and backups; test deletion end to end.',
          'Build tenant identity/isolation and tenant API-key lifecycle before offering an organization-level gateway.',
          'Move rate limiting and quotas to shared infrastructure; add per-tenant usage/cost accounting and alerting.',
          'Add human review/confirmation before customer-derived attacks become shared RAG memory.',
          'Review provider contracts, subprocessors, data regions, retention/training settings, and cross-border transfer basis.',
          'Run access-control, injection, privacy-leakage, dependency, backup-restore, and incident-response exercises with synthetic data.',
        ]} />
      </LegalSection>
    </LegalPageLayout>
  );
}
