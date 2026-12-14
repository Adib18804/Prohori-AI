import LegalPageLayout, { BulletList, LegalSection } from '@/components/legal/LegalPageLayout';

export default function PrivacyPolicy() {
  return (
    <LegalPageLayout
      eyebrow="Privacy"
      title="Privacy & Data Use"
      summary="What the current Prohori AI MVP processes, where prompts may go, and which privacy controls are not yet ready for a customer-data pilot."
    >
      <LegalSection title="Pilot status — synthetic/demo data only">
        <p className="font-semibold text-rose-800">The current MVP is not approved for real customer, production, confidential, or sensitive personal data.</p>
        <p>The project has not supplied a verified legal operator name, address, privacy contact, final retention schedule, or tested end-to-end deletion process. Do not use this draft as a production privacy notice or as evidence of legal compliance.</p>
      </LegalSection>

      <LegalSection title="1. Operator and privacy contact">
        <p>Prohori AI is currently a development-stage project. Its legal operator and monitored privacy contact have not been provided or verified. Before inviting external pilot users, publish the responsible legal entity/person, service address, privacy request channel, and security contact here and in the service configuration.</p>
      </LegalSection>

      <LegalSection title="2. Data the application handles">
        <p>Based on the current code, the service can process and store:</p>
        <BulletList items={[
          'Account email, username, password hash, role, status, warnings, and ban details.',
          'Full submitted prompts in protected-request records; a prompt hash, verdict, risk, and model/debate results are stored too.',
          'Blocked prompt excerpts in violation records and security/admin audit events, plus timestamps, IP address, and user-agent metadata.',
          'Provider usage data when returned by the AI provider. Do not assume token/cost fields are complete for failed calls.',
          'Browser authentication token and basic profile data in localStorage.',
        ]} />
        <p>Deleting a conversation is available in the application, but the project has not verified that this removes every associated audit, backup, provider-side, or derived attack-memory copy. Do not treat conversation deletion as a complete erasure workflow.</p>
      </LegalSection>

      <LegalSection title="3. Purposes and attack memory">
        <p>Data is used to authenticate users, screen prompts, return a security verdict, display chat history, enforce abuse controls, and diagnose system behavior. New customer events are no longer automatically added to shared RAG memory; older patterns, if present, may have been derived from blocked prompts using heuristic anonymization and may not be fully de-identified. For that reason, this MVP must use synthetic/demo prompts only until review, consent, curation, and deletion behavior are implemented and tested.</p>
      </LegalSection>

      <LegalSection title="4. AI providers and external processing">
        <p>Prompt content is sent to an external model provider when the screening pipeline or protected assistant calls that provider. The local Docker deployment checked on 13 December 2026 has credentials configured for Groq, Gemini, and OpenRouter. Groq is selected for the configured GPT-OSS route; the backend can try configured fallback providers after a failure. Credential presence does not mean each provider receives each prompt. Optional Serper credentials are also configured for threat-intelligence lookup.</p>
        <p>Providers, models, routing, and their current terms can differ in another deployment. Each operator must publish the active provider/model list and review the provider's retention, training, region, and subprocessors terms before sending personal or confidential information. Prohori AI does not control provider-side retention.</p>
      </LegalSection>

      <LegalSection title="5. Retention and deletion">
        <p>No automatic prompt/security-log expiry period or backup deletion schedule is currently implemented. Records may remain in PostgreSQL until manually deleted or the database is reset. The operator has not adopted an approved retention duration; therefore the project cannot promise a number of days for deletion.</p>
        <p>Before a pilot, the operator must approve purpose-based retention periods for raw prompts, violation excerpts, audit metadata, derived attack memory, and backups; implement and verify scheduled deletion; and publish a privacy request contact and response process.</p>
      </LegalSection>

      <LegalSection title="6. Bangladesh and international privacy considerations">
        <p>For Bangladesh-facing use, the current official text is the <a className="font-semibold text-indigo-700 underline" href="https://bdlaws.minlaw.gov.bd/act-details-1692.html?lang=en" target="_blank" rel="noreferrer">Personal Data Protection Act, 2026 (Act No. 63 of 2026)</a>. It addresses lawful processing, notice/transparency, data-subject rights, retention, security planning, incident handling, and cross-border data transfers. The official text is Bangla and says that Bangla prevails if an English translation conflicts. Applicability and implementation details must be reviewed by Bangladesh-qualified counsel.</p>
        <p>Other laws may apply based on the operator, customer, user location, data type, and where processing occurs. For example, GDPR can apply to certain processing involving people in the EEA; it must not be assumed to apply universally. No certification or compliance status is claimed.</p>
      </LegalSection>

      <LegalSection title="7. User privacy requests">
        <p>Access, correction, export, deletion, and consent-withdrawal requests need a verified operator and contact channel. Neither is currently configured. Until that workflow exists, this MVP should not be used to collect real customer personal data.</p>
      </LegalSection>
    </LegalPageLayout>
  );
}
