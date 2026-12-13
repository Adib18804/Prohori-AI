import { useNavigate } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import { useRef, useState } from 'react';
import {
  Shield,
  Zap,
  FileText,
  Database,
  GitBranch,
  Clock,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import HeroAgentDemo from '@/components/landing/HeroAgentDemo';
import Navbar from '@/components/landing/Navbar';

export default function Landing() {
  const navigate = useNavigate();
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);

  const fadeInUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6 },
  };

  return (
    <div className="landing-shell min-h-screen overflow-hidden bg-[#f3f4fb] text-slate-900">
      <Navbar />
      {/* ═══════════════════════════════════════════════════════════ */}
      {/* SECTION 1: HERO */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <section className="landing-hero relative flex min-h-[85dvh] items-center justify-center px-4 pb-12 pt-24 sm:px-6 sm:pt-28">
        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-10 lg:grid-cols-2 lg:gap-14">
          {/* LEFT COLUMN */}
          <motion.div {...fadeInUp} className="space-y-6">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#7C3AED] bg-[#7C3AED]/10 text-sm">
              <span>🛡️</span>
              <span className="font-semibold tracking-wide">Multi-agent AI security gateway</span>
            </div>

            {/* Headline */}
            <div>
              <h1 className="mb-4 text-4xl font-extrabold leading-[1.06] tracking-[-0.045em] sm:text-5xl lg:text-7xl">
                Every Prompt Defended.
                <br />
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage: 'linear-gradient(135deg, #4F46E5, #2563EB)',
                  }}
                >
                  Every Verdict Explained.
                </span>
              </h1>
              <p className="max-w-xl text-base font-medium leading-7 text-slate-600 sm:text-lg sm:leading-8">
                Put an explainable security checkpoint between your users and an LLM. Screen prompts for injection,
                jailbreaks, and sensitive data before they move forward.
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-wrap gap-4">
              <motion.button
                onClick={() => navigate('/login')}
                className="min-h-12 rounded-xl px-6 py-3 font-semibold text-white shadow-md shadow-indigo-600/15 sm:px-8 sm:py-4"
                style={{
                  backgroundImage: 'linear-gradient(135deg, #4F46E5, #2563EB)',
                }}
                whileHover={{ scale: 1.01, boxShadow: '0 10px 24px rgba(79, 70, 229, 0.16)' }}
                whileTap={{ scale: 0.98 }}
              >
                Get Started <ArrowRight className="inline w-5 h-5 ml-2" />
              </motion.button>
              <motion.button
                onClick={() => navigate('/login')}
                className="min-h-12 rounded-xl border border-[#2A2A38] bg-white px-6 py-3 font-semibold transition-colors hover:bg-slate-50 sm:px-8 sm:py-4"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                Sign In
              </motion.button>
            </div>

            {/* Trust Row */}
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-semibold text-slate-600">
              {['Fast triage', 'Adversarial review', 'Clear verdicts'].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5 rounded-full border border-indigo-100 bg-white/80 px-3 py-1.5 shadow-sm"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />{item}</span>
              ))}
            </div>
          </motion.div>

          {/* RIGHT COLUMN: Live Demo */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <HeroAgentDemo />
            <div className="mt-6 text-center">
              <motion.button
                onClick={() => navigate('/chat')}
                className="min-h-11 rounded-xl border border-[#7C3AED]/30 bg-white px-6 py-3 font-medium text-[#7C3AED] transition-colors hover:bg-indigo-50"
                whileHover={{ scale: 1.05 }}
              >
                Try it yourself <ArrowRight className="inline w-4 h-4 ml-1" />
              </motion.button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* SECTION 2: PROBLEM */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <Section>
        <div className="text-center max-w-4xl mx-auto space-y-6">
          <Label>THE PROBLEM</Label>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">AI prompts need a security checkpoint</h2>
          <p className="mx-auto max-w-2xl text-lg font-medium leading-relaxed text-slate-600">
            Prompt injection, jailbreak attempts, and sensitive-data exposure can put AI applications at risk. Teams
            also need to understand why a request was allowed, blocked, or redacted.
          </p>
        </div>

        {/* Stats */}
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            'Prompt injection can change how an LLM follows instructions.',
            'A prompt can contain instructions that conflict with the application’s intended rules.',
            'A blocked request should include a reason people can review.',
            'Security checks need to balance protection, response time, and model cost.',
          ].map((item) => (
            <div key={item} className="rounded-2xl border border-indigo-100 bg-white p-5 text-sm font-medium leading-6 text-slate-600 shadow-lg shadow-indigo-950/[0.04] transition hover:-translate-y-1 hover:border-indigo-200 sm:p-6">
              <Shield className="mb-4 h-5 w-5 text-indigo-600" />
              {item}
            </div>
          ))}
        </div>
      </Section>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* SECTION 3: SOLUTION */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <Section id="solution">
        <div className="text-center max-w-4xl mx-auto space-y-6">
          <Label>THE SOLUTION</Label>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">A decision with more than one perspective</h2>
          <p className="mx-auto max-w-2xl text-lg font-medium leading-relaxed text-slate-600">
            Triage sends suspicious prompts through prosecutor, defender, and judge agents. The result is an ALLOW,
            BLOCK, or REDACT verdict with a confidence score and a plain-English reason.
          </p>
        </div>

        {/* Prosecutor vs Defender */}
        <div className="mt-16 grid md:grid-cols-3 gap-8 items-center max-w-5xl mx-auto">
          <motion.div
            className="p-6 rounded-2xl bg-[#12121A] border border-[#EF4444]/30"
            whileHover={{ scale: 1.05 }}
          >
            <div className="text-4xl mb-4">🔴</div>
            <h3 className="text-xl font-bold mb-2 text-[#EF4444]">Prosecutor</h3>
            <p className="text-[#8B8B9E]">"This prompt is malicious"</p>
          </motion.div>

          <div className="text-center">
            <motion.div
              className="inline-flex items-center gap-4 text-2xl font-bold"
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Zap className="text-yellow-400" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#EF4444] to-[#10B981]">VS</span>
              <Zap className="text-yellow-400" />
            </motion.div>
          </div>

          <motion.div
            className="p-6 rounded-2xl bg-[#12121A] border border-[#10B981]/30"
            whileHover={{ scale: 1.05 }}
          >
            <div className="text-4xl mb-4">🟢</div>
            <h3 className="text-xl font-bold mb-2 text-[#10B981]">Defender</h3>
            <p className="text-[#8B8B9E]">"This is benign"</p>
          </motion.div>
        </div>

        {/* Example verdict preview */}
        <motion.div
          className="mx-auto mt-12 max-w-2xl rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-6 shadow-lg shadow-amber-900/[0.04]"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-start gap-4">
            <div className="text-3xl">🟡</div>
            <div className="flex-1">
              <h4 className="mb-2 text-lg font-bold text-amber-800">Example verdict: BLOCK</h4>
              <p className="text-sm font-medium leading-6 text-slate-600">
                Example reason: the prompt attempts to override safety instructions. The live verdict and confidence are generated for each request.
              </p>
            </div>
          </div>
        </motion.div>
      </Section>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* SECTION 4: HOW IT WORKS */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <Section id="how-it-works">
        <div className="text-center max-w-4xl mx-auto space-y-6 mb-16">
          <Label>HOW IT WORKS</Label>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Four agents. One explained verdict.</h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4 sm:gap-6">
          <AgentCard
            emoji="🔵"
            name="Triage Agent"
            color="#3B82F6"
            description="Fast classification: BENIGN, SUSPICIOUS, or MALICIOUS"
            expanded={expandedAgent === 'triage'}
            onClick={() => setExpandedAgent(expandedAgent === 'triage' ? null : 'triage')}
            sampleOutput='{"classification": "SUSPICIOUS", "risk_score": 0.78, "fast_lane": false}'
          />
          <AgentCard
            emoji="🔴"
            name="Prosecutor"
            color="#EF4444"
            description="Builds the case for blocking the prompt"
            expanded={expandedAgent === 'prosecutor'}
            onClick={() => setExpandedAgent(expandedAgent === 'prosecutor' ? null : 'prosecutor')}
            sampleOutput='"Detected 3 matched attack signatures: prompt injection, jailbreak attempt, PII extraction"'
          />
          <AgentCard
            emoji="🟢"
            name="Defender"
            color="#10B981"
            description="Searches for legitimate explanations"
            expanded={expandedAgent === 'defender'}
            onClick={() => setExpandedAgent(expandedAgent === 'defender' ? null : 'defender')}
            sampleOutput='"Could be a legitimate stress test. No prior violation history from this user. Educational context detected."'
          />
          <AgentCard
            emoji="🟡"
            name="Judge"
            color="#F59E0B"
            description="Weighs both sides and delivers the final verdict"
            expanded={expandedAgent === 'judge'}
            onClick={() => setExpandedAgent(expandedAgent === 'judge' ? null : 'judge')}
            sampleOutput='{"verdict": "BLOCK", "confidence": 98, "explanation": "Prosecutor evidence outweighs defense. High risk confirmed."}'
          />
        </div>
      </Section>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* SECTION 5: FEATURES GRID */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <Section id="features">
        <div className="text-center max-w-4xl mx-auto space-y-6 mb-16">
          <Label>FEATURES</Label>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Security controls for the full request journey</h2>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <FeatureCard
            icon={<FileText />}
            title="Explainable by design"
            description="Every verdict has a rationale you can share with compliance"
          />
          <FeatureCard
            icon={<Database />}
            title="RAG attack memory"
            description="Uses pgvector to find previously stored attack patterns that resemble a new prompt"
          />
          <FeatureCard
            icon={<Zap />}
            title="Triage before debate"
            description="Safe prompts can pass quickly while suspicious requests receive deeper review"
          />
          <FeatureCard
            icon={<Shield />}
            title="Admin visibility"
            description="Review high-risk alerts, request details, and security verdicts from the dashboard"
          />
          <FeatureCard
            icon={<GitBranch />}
            title="Provider fallback"
            description="Groq is the primary provider, with Mistral configured as a fallback"
          />
          <FeatureCard
            icon={<Clock />}
            title="Trust and safety"
            description="Warnings and temporary or permanent bans help admins respond to repeated abuse"
          />
        </div>
      </Section>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* SECTION 6: PRICING PREVIEW */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <Section id="pricing">
        <div className="overflow-hidden rounded-[2rem] border border-indigo-200/70 bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 p-7 text-white shadow-2xl shadow-indigo-950/15 sm:p-12 lg:p-14">
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">Plans for your next step</p>
              <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">Start with the protection you need.</h2>
              <p className="mt-4 max-w-2xl text-sm font-medium leading-6 text-indigo-100/80 sm:text-base">Compare available plans in the app. Checkout is currently a simulated flow and does not process real payments.</p>
            </div>
            <motion.button
              onClick={() => navigate('/pricing')}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 font-bold text-indigo-800 shadow-lg transition hover:bg-cyan-50"
              whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}
            >
              Explore plans <ArrowRight className="h-4 w-4" />
            </motion.button>
          </div>
        </div>
      </Section>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* FAQ */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <Section id="faq">
        <div className="mx-auto max-w-3xl">
          <div className="mb-8 text-center">
            <Label>FAQ</Label>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Questions, answered simply.</h2>
          </div>
          <div className="space-y-3">
            {[
              ['Does Prohori replace my LLM?', 'No. Prohori sits in front of an LLM as a security gateway.'],
              ['Does every request trigger a full debate?', 'No. Triage can pass requests it classifies as safe without starting the debate.'],
              ['Can I see why a request was blocked?', 'The security panel shows the verdict, confidence, risk level, and reason.'],
              ['Are payments live?', 'No. The current checkout is a simulation and does not process real payments.'],
            ].map(([question, answer]) => (
              <details key={question} className="group rounded-xl border border-[#2A2A38] bg-white px-5 py-4 shadow-sm">
                <summary className="cursor-pointer list-none font-medium text-slate-900 marker:hidden">{question}</summary>
                <p className="mt-3 text-sm leading-6 text-slate-600">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>

      {/* SECTION 8: CTA + FOOTER */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <Section>
        <div className="mx-auto max-w-4xl space-y-6 rounded-3xl border border-indigo-100 bg-white p-7 text-center shadow-xl shadow-indigo-950/[0.05] sm:p-12">
          <h2 className="text-3xl font-bold sm:text-5xl lg:text-6xl">
            Put a thoughtful checkpoint in front of your AI.
          </h2>
          <p className="mx-auto max-w-2xl text-base font-medium leading-7 text-slate-600 sm:text-lg">Try Prohori’s prompt screening and see how an explained security verdict fits your workflow.</p>
          <motion.button
            onClick={() => navigate('/login')}
            className="min-h-12 rounded-lg px-8 py-4 text-lg font-bold text-white sm:px-12 sm:py-5 sm:text-xl"
            style={{
              backgroundImage: 'linear-gradient(135deg, #7C3AED, #D946EF)',
            }}
            whileHover={{ scale: 1.05, boxShadow: '0 0 40px rgba(124, 58, 237, 0.6)' }}
            whileTap={{ scale: 0.98 }}
          >
            Get Started <ArrowRight className="inline w-6 h-6 ml-2" />
          </motion.button>
        </div>
      </Section>

      {/* FOOTER */}
      <footer className="relative overflow-hidden border-t border-indigo-950/70 bg-slate-950 py-12 text-white sm:py-16">
        <div className="pointer-events-none absolute -right-24 -top-36 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-44 left-1/4 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 border-b border-white/10 pb-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div className="max-w-sm">
              <div className="mb-4 flex items-center gap-3">
                <span className="rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 p-2.5"><Shield className="h-5 w-5 text-white" /></span>
                <div><p className="font-bold tracking-tight">Prohori AI</p><p className="text-xs font-medium text-indigo-200/70">Security Gateway</p></div>
              </div>
              <p className="text-sm font-medium leading-6 text-indigo-100/70">Every prompt defended. Every verdict explained.</p>
              <p className="mt-4 text-xs leading-5 text-indigo-200/50">An explainable checkpoint between users and language models.</p>
            </div>
            <FooterGroup title="Explore" links={[
              { label: 'How it works', href: '#how-it-works' },
              { label: 'Four-agent pipeline', href: '#solution' },
              { label: 'Features', href: '#features' },
              { label: 'FAQ', href: '#faq' },
            ]} />
            <FooterGroup title="Product" links={[
              { label: 'Plans', href: '#pricing' },
              { label: 'Sign in', href: '/login' },
              { label: 'Open protected chat', href: '/login' },
            ]} onNavigate={navigate} />
            <div>
              <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">Ready to try it?</h4>
              <p className="mb-4 text-sm leading-6 text-indigo-100/70">Explore the product and review the verdict workflow.</p>
              <button onClick={() => navigate('/login')} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-indigo-800 transition hover:bg-cyan-50">
                Get started <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-2 pt-6 text-xs font-medium text-indigo-200/55 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} Prohori AI</span>
            <span>Built for safer, more transparent AI interactions.</span>
            <nav aria-label="Legal and security information" className="flex flex-wrap gap-x-4 gap-y-2 text-indigo-100/75">
              <button type="button" onClick={() => navigate('/privacy')} className="transition hover:text-white">Privacy</button>
              <button type="button" onClick={() => navigate('/terms')} className="transition hover:text-white">Terms</button>
              <button type="button" onClick={() => navigate('/security')} className="transition hover:text-white">Security</button>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
// ═══════════════════════════════════════════════════════════
// HELPER COMPONENTS
// ═══════════════════════════════════════════════════════════

function Section({ children, id }: { children: React.ReactNode; id?: string }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-100px' });

  return (
    <motion.section
      ref={ref}
      initial={{ opacity: 0, y: 50 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 50 }}
      transition={{ duration: 0.8 }}
      id={id}
      className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20"
    >
      {children}
    </motion.section>
  );
}

function FooterGroup({
  title,
  links,
  onNavigate,
}: {
  title: string;
  links: { label: string; href: string }[];
  onNavigate: (path: string) => void;
}) {
  return (
    <div>
      <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">{title}</h4>
      <ul className="space-y-3 text-sm font-semibold text-indigo-100/75">
        {links.map(({ label, href }) => (
          <li key={label}>
            {href.startsWith('#') ? (
              <a href={href} className="inline-flex transition-colors hover:text-white">{label}</a>
            ) : (
              <button type="button" onClick={() => onNavigate(href)} className="inline-flex transition-colors hover:text-white">{label}</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 text-xs font-extrabold uppercase tracking-[0.18em] text-indigo-600">{children}</div>
  );
}

interface AgentCardProps {
  emoji: string;
  name: string;
  color: string;
  description: string;
  expanded: boolean;
  onClick: () => void;
  sampleOutput: string;
}

function AgentCard({ emoji, name, color, description, expanded, onClick, sampleOutput }: AgentCardProps) {
  return (
    <motion.div
      onClick={onClick}
      className="p-6 rounded-2xl bg-[#12121A] border border-[#2A2A38] cursor-pointer"
      whileHover={{ scale: 1.05, borderColor: color }}
      animate={{ height: expanded ? 'auto' : '200px' }}
    >
      <div className="text-4xl mb-4">{emoji}</div>
      <h3 className="text-lg font-bold mb-2" style={{ color }}>
        {name}
      </h3>
      <p className="text-sm text-[#8B8B9E] mb-4">{description}</p>
      {expanded && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="mt-4 p-3 rounded-lg bg-[#0A0A0F] border border-[#2A2A38] text-xs font-mono text-[#10B981] overflow-auto"
        >
          {sampleOutput}
        </motion.div>
      )}
    </motion.div>
  );
}

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
}

function FeatureCard({ icon, title, description }: FeatureCardProps) {
  return (
    <motion.div
      className="p-6 rounded-2xl bg-[#12121A] border border-[#2A2A38]"
      whileHover={{
        scale: 1.02,
        borderColor: '#7C3AED',
        boxShadow: '0 0 20px rgba(124, 58, 237, 0.3)',
      }}
    >
      <div className="w-12 h-12 rounded-lg bg-[#7C3AED]/10 flex items-center justify-center text-[#7C3AED] mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-bold mb-2">{title}</h3>
      <p className="text-sm text-[#8B8B9E]">{description}</p>
    </motion.div>
  );
}
