import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { ProhoriBrand } from '@/components/brand/ProhoriBrand';

type LegalPageLayoutProps = {
  eyebrow: string;
  title: string;
  summary: string;
  children: ReactNode;
};

export default function LegalPageLayout({ eyebrow, title, summary, children }: LegalPageLayoutProps) {
  const reduceMotion = useReducedMotion();
  return (
    <main className="min-h-screen bg-[#f5f7fc] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Prohori AI home" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
            <ProhoriBrand size="md" subtitle="AI security gateway" />
          </Link>
          <Link to="/" className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-indigo-700">
            <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">Back to home</span><span className="sm:hidden">Home</span>
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[minmax(0,1fr)_17rem] lg:px-8">
        <motion.article initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.4 }} className="min-w-0">
          <div className="mb-7 rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 p-6 text-white shadow-xl shadow-indigo-950/10 sm:p-10">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">{eyebrow}</p>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-indigo-100/85 sm:text-base">{summary}</p>
            <p className="mt-5 text-xs font-medium text-indigo-200/75">Draft for the Prohori AI MVP · Last updated 13 December 2026</p>
          </div>
          <div className="mb-7 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950 sm:p-5">
            <strong className="font-bold">MVP disclosure:</strong> This page describes the current project as understood from its code and configuration. It is a product-information draft, not legal advice or a claim of certification. The project owner must add verified operator/contact details and confirm deployment-specific practices before public production use.
          </div>
          <div className="legal-sections space-y-5">{children}</div>
          <div className="mt-8 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5 text-sm leading-6 text-slate-700">
            <p className="font-bold text-indigo-950">Need to ask about this page?</p>
            <p className="mt-1">Contact the organization that provided your Prohori AI account. The project does not yet publish a verified privacy or security contact address.</p>
          </div>
        </motion.article>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-6">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">Project information</p>
          <nav className="space-y-1 text-sm font-semibold">
            <LegalNavLink to="/privacy" label="Privacy" />
            <LegalNavLink to="/terms" label="Terms of Service" />
            <LegalNavLink to="/security" label="Security Overview" />
          </nav>
          <div className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
            <p className="font-semibold text-slate-700">Prohori AI · MVP</p>
            <p className="mt-1">AI security gateway with explainable prompt screening.</p>
          </div>
          <a href="https://github.com/Adib18804/Prohori-AI" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900">
            Project repository <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </aside>
      </div>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Prohori AI · MVP documentation</span>
          <div className="flex flex-wrap gap-x-4 gap-y-2 font-semibold">
            <Link className="hover:text-indigo-700" to="/privacy">Privacy</Link><Link className="hover:text-indigo-700" to="/terms">Terms</Link><Link className="hover:text-indigo-700" to="/security">Security</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

function LegalNavLink({ to, label }: { to: string; label: string }) {
  return <Link to={to} className="block rounded-lg px-3 py-2.5 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-800">{label}</Link>;
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  return <motion.section initial={reduceMotion ? false : { opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: reduceMotion ? 0 : 0.3 }} className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-7"><h2 className="text-lg font-bold tracking-tight text-slate-950 sm:text-xl">{title}</h2><div className="mt-3 space-y-3 text-sm leading-7 text-slate-700">{children}</div></motion.section>;
}

export function BulletList({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-1 pl-5 marker:text-indigo-500">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}
