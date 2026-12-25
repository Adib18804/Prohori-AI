import LegalPageLayout, { BulletList, LegalSection } from '@/components/legal/LegalPageLayout';

export default function TermsOfService() {
  return (
    <LegalPageLayout
      eyebrow="Service terms"
      title="Terms of Service"
      summary="Usage rules, tenant responsibilities, and MVP billing disclosures for the Prohori AI Security Gateway and Organization Workspace."
    >
      <LegalSection title="MVP & Demo Billing Disclosure">
        <p className="font-semibold text-amber-900">
          Prohori AI is currently provided as a development MVP for hackathon and pilot evaluation. The in-app billing and checkout experience is simulated—do not enter real payment card details.
        </p>
      </LegalSection>

      <LegalSection title="1. Platform Services">
        <p>
          Prohori AI provides two core products: (a) the <strong>Security Assessment API</strong> (<code className="rounded bg-[#f3f2ee] px-1.5 py-0.5 text-xs">POST /api/v1/gateway/assess</code>) for screening prompts before they reach your LLM, and (b) the <strong>Branded Company Workspace</strong> with domain-matched onboarding, shared token pools, and Client Admin governance.
        </p>
      </LegalSection>

      <LegalSection title="2. Organization & Client Admin Responsibilities">
        <BulletList items={[
          'Client Admins are responsible for approving legitimate members from their verified domain and managing per-member token caps and allowed AI models.',
          'Organization members must use the workspace in accordance with their organization’s internal acceptable-use policies.',
          'API key holders must store Bearer keys securely on their backend servers and revoke compromised keys immediately.',
        ]} />
      </LegalSection>

      <LegalSection title="3. Acceptable Use">
        <p>You agree not to:</p>
        <BulletList items={[
          'Attempt to bypass authentication, cross tenant boundaries, or disrupt gateway availability.',
          'Use the service to facilitate unlawful harm, credential theft, or unauthorized testing of third-party systems.',
          'Share credentials or circumvent account warnings, suspensions, or quota limits.',
        ]} />
      </LegalSection>

      <LegalSection title="4. Automated Verdicts & No Absolute Guarantee">
        <p>
          Security verdicts (ALLOW, BLOCK, REDACT) and risk scores are automated AI assessments designed to strengthen your defense-in-depth posture. They are not a substitute for application-level authorization, human oversight, or formal security audits.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
