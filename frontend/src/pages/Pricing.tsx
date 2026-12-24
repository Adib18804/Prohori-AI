import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen, Bot, Code2, GraduationCap, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import { useAuth } from '@/contexts/AuthContext';

const fxDate = '13 Dec 2026';
const marketReferences = [
  {
    product: 'Amazon Bedrock Guardrails · text content filter',
    usd: '$0.07 / 1,000 text units',
    bdt: '≈ ৳8.73 / 1,000 text units',
    note: 'A text unit is up to 1,000 characters. This is one filter charge, not a complete chatbot or Prohori price.',
    href: 'https://aws.amazon.com/bedrock/pricing/',
  },
  {
    product: 'Amazon Bedrock Guardrails · prompt attack filter',
    usd: '$0.08 / 1,000 text units',
    bdt: '≈ ৳9.98 / 1,000 text units',
    note: 'Published InvokeGuardrailChecks price. Other enabled filters may be charged separately.',
    href: 'https://aws.amazon.com/bedrock/pricing/',
  },
  {
    product: 'Amazon Bedrock Guardrails · sensitive information filter',
    usd: '$0.10 / 1,000 text units',
    bdt: '≈ ৳12.48 / 1,000 text units',
    note: 'Published filter price; regex filters have a separate pricing treatment.',
    href: 'https://aws.amazon.com/bedrock/pricing/',
  },
  {
    product: 'Intercom Fin AI Agent · chat/email outcome',
    usd: '$0.99 / outcome',
    bdt: '≈ ৳123.50 / outcome',
    note: 'Intercom’s published outcome price. It measures a resolved support outcome, not a security API request.',
    href: 'https://www.intercom.com/help/en/articles/8205718-fin-ai-agent-outcomes',
  },
];

export default function Pricing() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <Navbar />
      <main>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,.2),transparent_65%)]" />
      <section className="relative mx-auto max-w-7xl px-5 pb-20 pt-28 sm:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.5 }}
          className="mx-auto max-w-3xl text-center"
        >
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold tracking-wide text-violet-700">
            <ShieldCheck size={15} /> MVP · PILOT STAGE
          </div>
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-6xl">Pricing built on <span className="bg-gradient-to-r from-violet-600 to-blue-600 bg-clip-text text-transparent">measured usage.</span></h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Prohori’s own commercial rates are not validated yet. We are not presenting demo plan amounts as real market prices. Pilot quotes will account for request volume, model calls, tokens, and deployment scope.
          </p>
        </motion.div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <motion.article initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : 0.08 }} className="rounded-3xl border border-violet-200 bg-white p-6 shadow-sm sm:p-8">
            <Code2 className="h-6 w-6 text-violet-600" />
            <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-violet-700">For teams with an AI app</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Security Check API</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">Pilot quote based on agreed request limits and observed provider usage. Your app calls its own answer model only after an ALLOW verdict.</p>
            <p className="mt-5 rounded-xl border border-stone-200 bg-[#f3f4fb] p-4 text-sm font-medium text-slate-800">Pilot pricing: custom quote · USD quote with indicative BDT conversion</p>
            <button onClick={() => navigate('/developers')} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-violet-100">Read API quickstart <ArrowRight size={16} /></button>
          </motion.article>

          <motion.article initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : 0.16 }} className="rounded-3xl border border-cyan-200 bg-white p-6 shadow-sm sm:p-8">
            <Bot className="h-6 w-6 text-cyan-700" />
            <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-cyan-800">For teams without a chatbot</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Managed chatbot pilot</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">A future design-partner offer for one agreed business use case. Price depends on knowledge setup, traffic, model usage, and support needs. It is not currently a production-ready banking chatbot.</p>
            <p className="mt-5 rounded-xl border border-stone-200 bg-[#f3f4fb] p-4 text-sm font-medium text-slate-800">Pilot status: design-partner scope required · no public fixed rate</p>
            <button onClick={() => navigate('/chat')} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50">Explore chat demo <ArrowRight size={16} /></button>
          </motion.article>
        </div>

        <motion.section initial={reduceMotion ? false : { opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1 }} transition={{ duration: reduceMotion ? 0 : 0.4 }} className="mt-12 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-violet-700">Published market references</p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">Comparable prices—not Prohori charges</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">These official prices show different billing units: text filters versus completed support outcomes. They are useful reference points, not like-for-like comparisons.</p>
            </div>
            <p className="shrink-0 rounded-lg border border-stone-200 px-3 py-2 text-xs text-slate-600">Conversion: $1 ≈ ৳124.75 · <a className="underline underline-offset-2 hover:text-slate-900" href="https://www.bb.org.bd/en/index.php/econdata/exchangerate" target="_blank" rel="noreferrer">Bangladesh Bank, {fxDate}</a></p>
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {marketReferences.map((item, index) => (
              <motion.a
                key={item.product}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduceMotion ? 0 : index * 0.05 }}
                className="rounded-2xl border border-indigo-100 bg-[#f8f8ff] p-4 transition hover:border-violet-300 hover:bg-white"
              >
                <h3 className="text-sm font-semibold text-slate-900">{item.product}</h3>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  <span className="font-semibold text-violet-700">{item.usd}</span>
                  <span className="font-semibold text-cyan-800">{item.bdt}</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-600">{item.note}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-700">Open published source <ArrowRight size={13} /></span>
              </motion.a>
            ))}
          </div>

          <p className="mt-5 text-xs leading-5 text-slate-500">
            BDT figures are indicative conversions using Bangladesh Bank’s published USD/BDT rate for 13 Dec 2026. Banks, cards, and payment providers may use a different rate or add fees. AWS text units are based on character count, so they are not the same as Prohori requests or LLM tokens.
          </p>
        </motion.section>

        <motion.section initial={reduceMotion ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: reduceMotion ? 0 : 0.35 }} className="mt-6 rounded-3xl border border-amber-300/20 bg-amber-300/[.06] p-5 sm:p-7">
            <div className="flex items-start gap-3">
            <GraduationCap className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
            <div>
              <h2 className="text-lg font-semibold text-amber-950">Student discount: a standing 25% off eligible paid plans</h2>
              <p className="mt-2 text-sm leading-6 text-amber-900/80">The planned student program offers a 25% discount after student status is verified. It will apply when paid Prohori plans launch; the current checkout is simulated and cannot redeem it.</p>
            </div>
          </div>
        </motion.section>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button onClick={() => navigate('/developers')} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3 text-sm font-semibold text-white">Explore API quickstart <ArrowRight size={16} /></button>
          {isAuthenticated ? (
            <>
              <button onClick={() => navigate('/billing')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"><BookOpen size={16} /> Manage Plan / Billing</button>
              <button onClick={() => navigate('/chat')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50">Back to Chat <ArrowRight size={16} /></button>
            </>
          ) : (
            <button onClick={() => navigate('/login')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"><BookOpen size={16} /> Create a demo account</button>
          )}
        </div>

        <p className="mt-8 text-center text-xs text-slate-500">No real payment is currently processed by Prohori. Pilot prices, discounts, and product availability must be confirmed before purchase.</p>
      </section>
      </main>
      <footer className="border-t border-indigo-100 bg-white/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-bold text-slate-900">Prohori AI</span>
          <nav aria-label="Product and policy pages" className="flex flex-wrap gap-x-5 gap-y-2 font-medium">
            <button onClick={() => navigate('/developers')} className="hover:text-indigo-700">Developers</button>
            <button onClick={() => navigate('/privacy')} className="hover:text-indigo-700">Privacy</button>
            <button onClick={() => navigate('/terms')} className="hover:text-indigo-700">Terms</button>
            <button onClick={() => navigate('/security')} className="hover:text-indigo-700">Security</button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
