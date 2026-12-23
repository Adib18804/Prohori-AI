import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, CreditCard, FileText, LockKeyhole, Settings as SettingsIcon, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import ProductPreferences from '@/components/ProductPreferences';

export default function Settings() {
  const { isSuperAdmin } = useAuth();

  return (
    <div className="min-h-full bg-[#fbfaf8] px-4 py-6 text-slate-900 sm:px-6 sm:py-9 lg:px-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-7">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Workspace</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Manage your account and find Prohori AI security and privacy information.</p>
        </div>

        <ProductPreferences />
        <section className="mb-5 rounded-2xl border border-teal-200 bg-teal-50/80 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-teal-700 shadow-sm"><ShieldCheck className="h-5 w-5" /></span>
            <div>
              <h2 className="font-semibold text-teal-950">Prompt protection is managed by Prohori AI</h2>
              <p className="mt-1 text-sm leading-6 text-teal-900/80">Security thresholds and model routing are service-level controls. They are not changed by personal account settings, so your prompts continue to be screened consistently.</p>
              {isSuperAdmin && <Link to="/admin/settings" className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-teal-800 underline underline-offset-4">Open admin security settings <ChevronRight className="h-4 w-4" /></Link>}
            </div>
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2">
          <SettingsLink to="/profile" icon={<User className="h-5 w-5" />} title="Profile" description="View your username, email, role, and account status." />
          <SettingsLink to="/billing" icon={<CreditCard className="h-5 w-5" />} title="Plan & billing" description="Review available plan and billing information." />
          <SettingsLink to="/security" icon={<LockKeyhole className="h-5 w-5" />} title="Security overview" description="Learn how Prohori AI screens prompts and handles threats." />
          <SettingsLink to="/privacy" icon={<FileText className="h-5 w-5" />} title="Privacy & data use" description="See what information the current MVP may process." />
          <SettingsLink to="/terms" icon={<SettingsIcon className="h-5 w-5" />} title="Terms of service" description="Read the current MVP service terms and limitations." />
        </div>

        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
          Prohori AI is currently an MVP. Check the Privacy and Security pages before using the service; the current deployment is intended for synthetic/demo data only.
        </p>
      </div>
    </div>
  );
}

function SettingsLink({ to, icon, title, description }: { to: string; icon: ReactNode; title: string; description: string }) {
  return (
    <Link to={to} className="group flex min-h-24 items-center gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md sm:p-5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block font-semibold text-slate-900">{title}</span><span className="mt-1 block text-sm leading-5 text-slate-600">{description}</span></span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-700" />
    </Link>
  );
}
