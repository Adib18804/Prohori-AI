import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import Navbar from '@/components/landing/Navbar';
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
    <div className="min-h-screen bg-[#fbfaf8] text-slate-900 antialiased">
      <Navbar />

      <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-16 pt-28 sm:px-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:px-8">
        <motion.article
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.35 }}
          className="min-w-0"
        >
          <Link
            to="/"
            className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-teal-700 transition hover:text-teal-800"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Prohori AI
          </Link>

          <div className="mb-7 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs sm:p-9">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-stone-200 bg-[#f3f2ee] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-800">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" /> {eyebrow}
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 sm:text-base">{summary}</p>
            <p className="mt-4 text-xs font-medium text-slate-400">Prohori AI · Enterprise Security Gateway Documentation</p>
          </div>

          <div className="legal-sections space-y-5">{children}</div>

          <div className="mt-8 rounded-2xl border border-stone-200 bg-[#f3f2ee]/70 p-5 text-sm leading-6 text-slate-700">
            <p className="font-semibold text-slate-950">Questions about governance or privacy?</p>
            <p className="mt-1 text-slate-600">
              Organization members can contact their Client Admin directly. For platform-level inquiries, submit a support ticket from your Prohori workspace.
            </p>
          </div>
        </motion.article>

        <aside className="h-fit rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs lg:sticky lg:top-24">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Trust &amp; Legal</p>
          <nav className="space-y-1 text-sm font-medium">
            <LegalNavLink to="/security" label="Security Overview" />
            <LegalNavLink to="/privacy" label="Privacy & Data Use" />
            <LegalNavLink to="/terms" label="Terms of Service" />
          </nav>

          <div className="mt-5 border-t border-stone-200 pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Platform</p>
            <nav className="space-y-1 text-sm font-medium">
              <LegalNavLink to="/developers" label="Developers" />
              <LegalNavLink to="/api-docs" label="API Docs" />
              <LegalNavLink to="/pricing" label="Pricing" />
            </nav>
          </div>

          <a
            href="https://github.com/Adib18804/Prohori-AI"
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
          >
            Project repository <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </aside>
      </main>

      <footer className="border-t border-stone-200 bg-[#f3f2ee] px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <ProhoriBrand size="sm" subtitle="Explainable AI Security Gateway" />
          <div className="flex flex-wrap gap-5 text-xs font-medium text-slate-600">
            <Link className="hover:text-teal-700" to="/developers">Developers</Link>
            <Link className="hover:text-teal-700" to="/api-docs">API Docs</Link>
            <Link className="hover:text-teal-700" to="/pricing">Pricing</Link>
            <Link className="hover:text-teal-700" to="/security">Security</Link>
            <Link className="hover:text-teal-700" to="/privacy">Privacy</Link>
            <Link className="hover:text-teal-700" to="/terms">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function LegalNavLink({ to, label }: { to: string; label: string }) {
  const { pathname } = useLocation();
  const active = pathname === to;
  return (
    <Link
      to={to}
      className={`block rounded-lg px-3 py-2 transition ${
        active
          ? 'bg-teal-50 font-semibold text-teal-800'
          : 'text-slate-600 hover:bg-[#f3f2ee] hover:text-slate-950'
      }`}
    >
      {label}
    </Link>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.section
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: reduceMotion ? 0 : 0.25 }}
      className="scroll-mt-24 rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs sm:p-7"
    >
      <h2 className="text-lg font-bold tracking-tight text-slate-950 sm:text-xl">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-7 text-slate-700">{children}</div>
    </motion.section>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-teal-700">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
