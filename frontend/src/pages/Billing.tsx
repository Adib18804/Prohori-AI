import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  Loader2,
  Receipt,
  Shield,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

const API = API_BASE_URL;

type Usage = {
  plan_code: string;
  plan_name: string;
  monthly_debates: number;
  debates_used: number;
  debates_remaining: number;
  usage_percent: number;
  reset_date: string | null;
  alert_level?: 'ok' | 'warning_80' | 'limit_100';
  academic_eligible?: boolean;
  organization?: { name: string; plan: string; seat_limit: number; monthly_quota: number } | null;
};

type Subscription = {
  plan_code: string;
  plan_name: string;
  status: string;
  current_period_end: string | null;
  gateway?: string;
  academic_eligible?: boolean;
};

type Invoice = {
  id: string;
  invoice_number: string;
  date: string | null;
  period_end: string | null;
  plan_name: string;
  plan_code: string;
  amount: number;
  currency: string;
  status: string;
  gateway: string;
};

export default function Billing() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { token } = useAuth();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(params.get('success') === 'true' ? 'Your plan is active. Welcome aboard.' : '');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) {
      navigate('/login?redirect=/billing');
      return;
    }
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [usageResponse, subscriptionResponse, invoicesResponse] = await Promise.all([
        fetch(`${API}/billing/usage`, { headers }),
        fetch(`${API}/billing/me`, { headers }),
        fetch(`${API}/billing/invoices`, { headers }),
      ]);
      if (!usageResponse.ok || !subscriptionResponse.ok) {
        throw new Error('Billing information could not be loaded.');
      }
      setUsage(await usageResponse.json());
      setSubscription(await subscriptionResponse.json());
      if (invoicesResponse.ok) {
        const invData = await invoicesResponse.json();
        setInvoices(invData.invoices || []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Billing information could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  const cancel = async () => {
    if (!token || !window.confirm('Cancel your subscription and switch to the Free plan?')) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`${API}/billing/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Could not cancel subscription.');
      setMessage('Subscription canceled. Your account is now on the Free plan.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not cancel subscription.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center bg-[#fbfaf8] text-teal-700">
        <Loader2 className="animate-spin" aria-label="Loading billing" />
      </div>
    );
  }
  if (!usage || !subscription) {
    return (
      <div className="min-h-full bg-[#fbfaf8] p-6 text-center text-slate-700 sm:p-10">
        {error || 'Billing is unavailable.'}
        <button onClick={() => void load()} className="ml-3 font-semibold text-teal-800 underline underline-offset-2">
          Retry
        </button>
      </div>
    );
  }

  const active = subscription.status === 'active';
  const percent = Math.min(100, Math.max(0, usage.usage_percent));
  const period = subscription.current_period_end
    ? new Date(subscription.current_period_end).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'No upcoming billing date';
  const gatewayLabel =
    subscription.gateway === 'stripe'
      ? 'Stripe Checkout'
      : subscription.gateway === 'sslcommerz'
      ? 'SSLCommerz (BDT)'
      : 'Pilot Checkout';

  return (
    <main className="min-h-full bg-[#fbfaf8] px-4 py-7 text-slate-900 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-teal-800">
            <Shield size={16} /> Billing &amp; Organization Quota
            {subscription.academic_eligible && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                <GraduationCap size={13} /> 25% Academic Discount Eligible
              </span>
            )}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">Billing &amp; subscription</h1>
          <p className="mt-2 text-slate-600">
            Manage your protection plan, shared organization pool, and invoice history.
          </p>
        </div>

        {usage.alert_level === 'limit_100' && (
          <p role="alert" className="mb-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <AlertTriangle size={17} /> You have reached 100% of your monthly protected request quota. Upgrade your plan to avoid interruptions.
          </p>
        )}
        {usage.alert_level === 'warning_80' && (
          <p role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle size={17} /> You have used {usage.usage_percent}% of your monthly quota.
          </p>
        )}

        {message && (
          <p role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 size={17} />
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <XCircle size={17} />
            {error}
          </p>
        )}

        <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-2xl font-semibold">{subscription.plan_name}</h2>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    active ? 'bg-emerald-50 text-emerald-800' : 'bg-stone-100 text-slate-600'
                  }`}
                >
                  {active ? 'Active' : 'Free plan'}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {active
                  ? 'Your subscription is active and synced with your workspace quota.'
                  : 'Upgrade for higher request quotas and Organization Workspace governance.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/pricing')}
                className="min-h-11 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {active ? 'Change plan' : 'Explore plans'} <ArrowUpRight size={15} className="ml-1 inline" />
              </button>
              {active && (
                <button
                  disabled={busy}
                  onClick={() => void cancel()}
                  className="min-h-11 rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                >
                  {busy ? 'Canceling…' : 'Cancel subscription'}
                </button>
              )}
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-[#f7f6f2] p-5">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <CalendarDays size={16} /> Next billing date
              </div>
              <p className="mt-3 text-lg font-semibold text-slate-900">{active ? period : '—'}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-[#f7f6f2] p-5">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <CreditCard size={16} /> Billing gateway
              </div>
              <p className="mt-3 text-lg font-semibold text-slate-900">{active ? gatewayLabel : 'No active payment'}</p>
            </div>
          </div>

          {usage.organization && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/60 p-4 text-sm">
              <div className="flex items-center gap-2.5 font-semibold text-teal-900">
                <Building2 size={17} />
                <span>Organization Synced: {usage.organization.name}</span>
              </div>
              <span className="text-xs font-medium text-teal-800">
                Plan: {usage.organization.plan.toUpperCase()} · {usage.organization.seat_limit} seats ·{' '}
                {usage.organization.monthly_quota.toLocaleString()} tokens/mo
              </span>
            </div>
          )}

          <div className="mt-8">
            <div className="mb-3 flex justify-between gap-3 text-sm">
              <span className="font-medium text-slate-700">Protected requests</span>
              <span className="text-slate-600">
                {usage.debates_used.toLocaleString()} / {usage.monthly_debates.toLocaleString()}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {usage.debates_remaining.toLocaleString()} requests remaining · {usage.plan_code}
            </p>
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-2">
            <Receipt size={18} className="text-teal-700" />
            <h2 className="font-semibold">Billing history &amp; invoices</h2>
          </div>

          {invoices.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No invoices yet. Upgraded plans will appear here automatically.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Invoice</th>
                    <th className="py-2.5 pr-4">Plan</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Gateway</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="text-slate-700">
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900">{inv.invoice_number}</td>
                      <td className="py-3 pr-4 font-medium">{inv.plan_name}</td>
                      <td className="py-3 pr-4 text-xs text-slate-500">
                        {inv.date ? new Date(inv.date).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 pr-4 font-semibold">
                        ${inv.amount.toFixed(2)} {inv.currency}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">{inv.gateway}</td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            inv.status === 'Paid'
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-stone-100 text-slate-600'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
