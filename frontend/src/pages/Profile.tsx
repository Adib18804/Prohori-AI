import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CreditCard, LockKeyhole, Settings, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

export default function Profile() {
  const { user } = useAuth();
  const initial = user?.username?.trim()?.charAt(0)?.toUpperCase() || 'U';
  const role = user?.role?.replace(/_/g, ' ') || 'user';

  return (
    <div className="min-h-full bg-[#fbfaf8] px-4 py-6 text-slate-900 sm:px-6 sm:py-9 lg:px-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-7">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Your workspace</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Profile</h1>
          <p className="mt-2 text-sm text-slate-600">Review your Prohori AI account details and shortcuts.</p>
        </div>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="profile-heading">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-teal-700 text-2xl font-bold text-white">{initial}</div>
            <div className="min-w-0 flex-1">
              <h2 id="profile-heading" className="truncate text-xl font-bold">{user?.username || 'User'}</h2>
              <p className="mt-1 truncate text-sm text-slate-600">{user?.email || 'Email unavailable'}</p>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold capitalize text-teal-800">
                <ShieldCheck className="h-3.5 w-3.5" /> {role}
              </span>
            </div>
            <Link to="/settings" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50">
              <Settings className="h-4 w-4" /> Account settings
            </Link>
          </div>

          <dl className="mt-7 grid gap-3 border-t border-stone-100 pt-6 sm:grid-cols-2">
            <div className="rounded-xl bg-[#f7f6f2] p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Username</dt>
              <dd className="mt-1 break-all text-sm font-semibold text-slate-900">{user?.username || '—'}</dd>
            </div>
            <div className="rounded-xl bg-[#f7f6f2] p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Email address</dt>
              <dd className="mt-1 break-all text-sm font-semibold text-slate-900">{user?.email || '—'}</dd>
            </div>
            <div className="rounded-xl bg-[#f7f6f2] p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Account status</dt>
              <dd className="mt-1 text-sm font-semibold text-emerald-700">{user?.is_active === false ? 'Inactive' : 'Active'}</dd>
            </div>
            <div className="rounded-xl bg-[#f7f6f2] p-4">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Role</dt>
              <dd className="mt-1 text-sm font-semibold capitalize text-slate-900">{role}</dd>
            </div>
          </dl>
        </section>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <ProfileLink to="/settings" icon={<Settings className="h-5 w-5" />} title="Settings" description="View workspace, security, and privacy options." />
          <ProfileLink to="/billing" icon={<CreditCard className="h-5 w-5" />} title="Plan & billing" description="Review the current plan and billing page." />
          <ProfileLink to="/security" icon={<LockKeyhole className="h-5 w-5" />} title="Security information" description="See how prompt screening and account controls work." />
          <ProfileLink to="/privacy" icon={<User className="h-5 w-5" />} title="Privacy & data use" description="Read what information the MVP processes." />
        </div>
      </div>
    </div>
  );
}

function ProfileLink({ to, icon, title, description }: { to: string; icon: ReactNode; title: string; description: string }) {
  return (
    <Link to={to} className="group flex min-h-24 items-center gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md sm:p-5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block font-semibold text-slate-900">{title}</span><span className="mt-1 block text-sm leading-5 text-slate-600">{description}</span></span>
      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-700" />
    </Link>
  );
}
