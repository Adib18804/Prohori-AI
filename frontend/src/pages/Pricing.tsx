import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Building2, CheckCircle2, Code2, GraduationCap, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import { useAuth } from '@/contexts/AuthContext';

export default function Pricing() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#fbfaf8] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.35 }}
          className="mx-auto max-w-3xl text-center"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-stone-200 bg-[#f3f2ee] px-3.5 py-1.5 text-xs font-semibold tracking-wide text-teal-800">
            <ShieldCheck className="h-4 w-4 text-teal-700" /> Transparent SaaS &amp; API Plans
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Flexible pricing for <span className="text-teal-700">API teams &amp; organizations</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
            Start free in the sandbox, deploy a Branded Company Workspace with a shared token pool, or scale the Security Assessment API across your enterprise applications.
          </p>
        </motion.div>

        {/* Three-Tier Plan Grid */}
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {/* Free Sandbox */}
          <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs sm:p-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Free Sandbox</p>
              <p className="mt-3 text-4xl font-bold text-slate-950">
                $0<span className="text-sm font-normal text-slate-500"> / month</span>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Evaluate Protected Chat and the Security Assessment API with instant explainable verdicts.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Protected Chat workspace</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> English, বাংলা &amp; Banglish screening</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Explainable risk scores &amp; debate trace</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Sandbox tenant API key</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? '/billing' : '/login')}
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-[#f3f2ee]"
            >
              {isAuthenticated ? 'Manage in Billing' : 'Start Free'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Organization Workspace */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-teal-700 bg-white p-6 shadow-sm sm:p-8">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Organization Workspace</p>
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                  Most Popular
                </span>
              </div>
              <p className="mt-3 text-4xl font-bold text-slate-950">
                $49<span className="text-sm font-normal text-slate-500"> / month</span>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Branded multi-tenant workspace for companies, banks, and universities with a shared token pool.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Shared org token pool + per-member caps</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Domain-matched invite links &amp; Client Admin approval</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Model governance &amp; internal audit logs</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Zero-Access Client Privacy isolation</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? '/billing' : '/login')}
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              {isAuthenticated ? 'Upgrade in Billing' : 'Create Organization Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Enterprise & API Scale */}
          <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs sm:p-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Enterprise &amp; API Scale</p>
              <p className="mt-3 text-4xl font-bold text-slate-950">Custom</p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                High-throughput Security Assessment API quotas, custom policies, and dedicated Prohori technical support.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Custom monthly API request quotas</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Dedicated Prohori Technical Manager</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Control Plane diagnostics &amp; SLA support</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Custom token pool top-ups &amp; BDT/USD invoicing</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => navigate('/developers')}
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-[#f3f2ee]"
            >
              Explore Security API
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Two Product Paths + Academic Discount */}
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <Code2 className="h-5 w-5 text-teal-700" />
            <h2 className="mt-3 text-base font-bold text-slate-950">Model A · Security Assessment API</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Ideal for engineering teams with existing chatbots or AI agents. Pay by monthly request quota using SHA-256 hashed tenant API keys.
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <Building2 className="h-5 w-5 text-teal-700" />
            <h2 className="mt-3 text-base font-bold text-slate-950">Model B · Branded Company Workspace</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Ideal for organizations without an internal AI app. Buy a shared token pool and let your Client Admin govern members, models, and budgets.
            </p>
          </div>
          <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-6">
            <GraduationCap className="h-5 w-5 text-teal-700" />
            <h2 className="mt-3 text-base font-bold text-slate-950">25% Verified Student &amp; University Discount</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Academic institutions and verified students (e.g., <code className="rounded bg-white px-1 py-0.5 text-[11px]">.edu.bd</code>) receive 25% off workspace and API plans.
            </p>
          </div>
        </div>

        {/* MVP Demo Billing Disclosure */}
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-xs leading-relaxed text-amber-950">
          <span className="font-semibold">MVP Demo Billing Notice:</span> The current billing &amp; checkout flow inside the workspace is simulated for hackathon and pilot evaluation. Do not enter real payment card details.
        </div>
      </main>
    </div>
  );
}
