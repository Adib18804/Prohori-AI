import LegalPageLayout, { BulletList, LegalSection } from '@/components/legal/LegalPageLayout';

export default function PrivacyPolicy() {
  return (
    <LegalPageLayout
      eyebrow="Privacy"
      title="Privacy & Data Use"
      summary="How Prohori AI isolates organization data, separates Control Plane diagnostics from Data Plane chats, and handles account records."
    >
      <LegalSection title="MVP Evaluation Notice">
        <p className="font-semibold text-amber-900">
          Prohori AI is currently an MVP intended for pilot and synthetic/demo evaluation. Do not submit regulated personal, financial, or confidential production data until a signed Data Processing Agreement (DPA) is in place.
        </p>
      </LegalSection>

      <LegalSection title="1. Control Plane vs. Data Plane Privacy">
        <p>
          Prohori AI enforces Zero-Access Client Privacy between platform operators and customer organizations:
        </p>
        <BulletList items={[
          'Control Plane (Prohori Super Admin & Technical Support): Sees only privacy-safe operational telemetry—organization status, seat counts, API key health, quota usage, and support tickets. Raw organization prompts and chat contents are masked.',
          'Data Plane (Client Admin & Organization): Each organization workspace is strictly isolated by organization_id. Only the organization’s authorized Client Admin can audit internal member usage, token consumption, and flagged activity.',
        ]} />
      </LegalSection>

      <LegalSection title="2. Data Processed by the Platform">
        <BulletList items={[
          'Account identity: Full name, username, email address, password hash, role, organization membership, and account status.',
          'Security assessment records: Prompt screening verdicts (ALLOW / BLOCK / REDACT), risk scores, attack categories, and explainable reasoning.',
          'Tenant API key metadata: Key prefix, SHA-256 hash, monthly quota, and request counts (plaintext keys are never stored).',
          'Organization governance data: Domain verification settings, approved models, shared token pool balances, and per-member token usage.',
        ]} />
      </LegalSection>

      <LegalSection title="3. Upstream AI Providers">
        <p>
          When a prompt is screened or forwarded in Protected Chat, it is processed by the configured upstream LLM provider (such as Groq, Gemini, or OpenRouter). Client Admins can toggle which models are permitted inside their organization workspace.
        </p>
      </LegalSection>

      <LegalSection title="4. Bangladesh & International Privacy Alignment">
        <p>
          For Bangladesh deployments, Prohori AI tracks the{' '}
          <a className="font-semibold text-teal-700 underline" href="https://bdlaws.minlaw.gov.bd/act-details-1692.html?lang=en" target="_blank" rel="noreferrer">
            Personal Data Protection Act, 2026
          </a>{' '}
          and international privacy principles (including GDPR data minimization and tenant isolation). Formal legal review and automated retention schedules are part of our commercial readiness roadmap.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
