import LegalPageLayout, { BulletList, LegalSection } from '@/components/legal/LegalPageLayout';

export default function SecurityOverview() {
  return (
    <LegalPageLayout
      eyebrow="Trust & security"
      title="Security Overview"
      summary="An accurate architecture-based overview of Prohori AI's security controls, 4-tier RBAC, Zero-Access Client Privacy, and MVP boundaries."
    >
      <LegalSection title="MVP & Pilot Disclosure">
        <p className="font-semibold text-amber-900">
          Prohori AI is a functional B2B AI SaaS MVP built for hackathon and pilot evaluation. Use synthetic/demo data until an independent penetration test and formal compliance audit are completed.
        </p>
        <p>
          This page documents the real controls implemented in the platform today alongside the additional hardening required before regulated production deployment.
        </p>
      </LegalSection>

      <LegalSection title="1. Request Security Pipeline">
        <p>
          Prompts submitted through the Protected Chat Workspace (<code className="rounded bg-[#f3f2ee] px-1.5 py-0.5 text-xs">/api/v1/protect</code>) or the Security Assessment API (<code className="rounded bg-[#f3f2ee] px-1.5 py-0.5 text-xs">POST /api/v1/gateway/assess</code>) pass through Prohori's fast-lane heuristics and multi-agent reasoning orchestrator. The gateway evaluates English, বাংলা, and Banglish inputs for prompt injection, jailbreaks, and credential harvesting before returning an explainable <code className="rounded bg-[#f3f2ee] px-1.5 py-0.5 text-xs">ALLOW</code>, <code className="rounded bg-[#f3f2ee] px-1.5 py-0.5 text-xs">BLOCK</code>, or <code className="rounded bg-[#f3f2ee] px-1.5 py-0.5 text-xs">REDACT</code> verdict.
        </p>
        <p>
          If the security orchestrator fails, the gateway fails closed with a conservative <code className="rounded bg-[#f3f2ee] px-1.5 py-0.5 text-xs">BLOCK</code> verdict.
        </p>
      </LegalSection>

      <LegalSection title="2. 4-Tier Enterprise RBAC & Zero-Access Client Privacy">
        <BulletList items={[
          'Super Admin (Platform Owner/CEO): Manages platform-wide operations, approves new Client Admin organizations, promotes Prohori Admins, and views aggregate billing metrics.',
          'Prohori Admin (Technical Support/CTO): Monitors Control Plane telemetry (API key health, quotas, error rates, support tickets) without reading private client chats or raw prompts.',
          'Client Admin (Organization IT/Security Lead): Governs their own organization workspace—approving domain-matched join requests, toggling allowed AI models, managing the shared token pool, and auditing internal organization usage.',
          'Organization Member / Standard User: Uses Protected Chat within their organization token cap and approved models; cannot view admin invite links, other members, or pending requests.',
          'Strict Control Plane vs. Data Plane Isolation: Organization prompts and chats are masked from Prohori platform admins by default.',
        ]} />
      </LegalSection>

      <LegalSection title="3. Authentication, Tenant API Keys & Quotas">
        <BulletList items={[
          'Passwords are stored as salted cryptographic hashes, never plaintext. Sessions use JWT access tokens with refresh token support.',
          'Tenant API keys for the Security Assessment API are revealed once at creation, stored as SHA-256 hashes, enforce monthly request quotas (HTTP 429 on limit), and can be revoked in real time.',
          'Organization workspaces enforce both a shared organization token pool and per-member monthly token caps in real time.',
          'Per-user rate limiting protects the gateway from abuse; distributed Redis-backed rate limiting is planned for multi-replica production scaling.',
        ]} />
      </LegalSection>

      <LegalSection title="4. Framework Alignment">
        <p>
          Prohori AI aligns its risk categories and governance design with the{' '}
          <a className="font-semibold text-teal-700 underline" href="https://www.nist.gov/cyberframework" target="_blank" rel="noreferrer">
            NIST Cybersecurity Framework 2.0
          </a>, the{' '}
          <a className="font-semibold text-teal-700 underline" href="https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf" target="_blank" rel="noreferrer">
            NIST AI RMF Generative AI Profile
          </a>, and the{' '}
          <a className="font-semibold text-teal-700 underline" href="https://genai.owasp.org/llm-top-10/" target="_blank" rel="noreferrer">
            OWASP Top 10 for LLM Applications
          </a>{' '}
          as engineering references.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
