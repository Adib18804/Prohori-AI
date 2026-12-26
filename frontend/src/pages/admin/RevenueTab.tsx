import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { DollarSign, Radio, RefreshCw, TrendingUp, UserPlus, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

interface RevenuePlanRow {
  plan_code: string;
  plan_name: string;
  price_usd_cents: number;
  user_count: number;
  monthly_revenue_cents: number;
}

interface RevenueResponse {
  mrr_cents: number;
  arr_cents: number;
  revenue_by_plan: RevenuePlanRow[];
  new_signups_30d: number;
  total_active_users: number;
  paying_users: number;
  conversion_rate: number;
}

const PLAN_COLORS = ['#0f766e', '#0284c7', '#d97706', '#059669', '#475569'];

export default function RevenueTab() {
  const { token, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<RevenueResponse | null>(null);
  const [error, setError] = useState('');

  const fetchRevenue = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/revenue`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        setError('Session expired. Please sign in again.');
        return;
      }
      if (!res.ok) throw new Error('Could not load revenue metrics.');
      const json: RevenueResponse = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load revenue metrics.');
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    void fetchRevenue();
  }, [fetchRevenue]);

  const mrr = (data?.mrr_cents ?? 0) / 100;
  const arr = (data?.arr_cents ?? 0) / 100;

  const planChartData = (data?.revenue_by_plan || []).map((row, idx) => ({
    name: row.plan_name,
    revenue: row.monthly_revenue_cents / 100,
    users: row.user_count,
    color: PLAN_COLORS[idx % PLAN_COLORS.length],
  }));

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-700">
            SaaS Billing &amp; Growth
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
            Revenue
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              <Radio className="h-3 w-3 animate-pulse" /> LIVE DATA
            </span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live subscription recurring revenue, active paid seats, and plan conversion metrics.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchRevenue()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:text-teal-800 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: 'Monthly Recurring (MRR)',
            value: `$${mrr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            sub: `${data?.paying_users ?? 0} active paid accounts`,
            icon: DollarSign,
            tone: 'bg-teal-50 text-teal-700 border-teal-200',
          },
          {
            title: 'Annual Run Rate (ARR)',
            value: `$${arr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            sub: 'Projected 12-month recurring',
            icon: TrendingUp,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          },
          {
            title: 'Conversion Rate',
            value: `${data?.conversion_rate ?? 0}%`,
            sub: `${data?.paying_users ?? 0} of ${data?.total_active_users ?? 0} active users`,
            icon: Users,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
          },
          {
            title: 'New Signups (30d)',
            value: (data?.new_signups_30d ?? 0).toLocaleString(),
            sub: 'Accounts created in last 30 days',
            icon: UserPlus,
            tone: 'bg-amber-50 text-amber-700 border-amber-200',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.title}
                </span>
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${card.tone}`}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
              </div>
              <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                {loading && !data ? '…' : card.value}
              </div>
              <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">Monthly Revenue by Plan</h2>
          <p className="mb-4 text-xs text-slate-500">Live recurring USD revenue grouped by subscription tier</p>

          {planChartData.length === 0 ? (
            <div className="flex h-[260px] items-center justify-center text-xs text-slate-400">
              No active paid subscriptions yet. Activate a plan via Demo Billing to see live revenue.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={planChartData} barSize={44}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 12 }} tickLine={false} />
                <YAxis stroke="#64748b" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(v: number) => [`$${v.toFixed(2)}`, 'Monthly Revenue']}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e7e5e4',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="revenue" fill="#0f766e" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Plan Share</h2>
          <p className="mb-4 text-xs text-slate-500">Distribution of paid accounts</p>

          {planChartData.length === 0 ? (
            <div className="flex h-[220px] items-center justify-center text-xs text-slate-400">
              No paid plan breakdown available yet.
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={planChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="revenue"
                  >
                    {planChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => [`$${v.toFixed(2)}`, 'MRR']}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e7e5e4',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-3 space-y-2 border-t border-stone-100 pt-3">
                {planChartData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.name} ({item.users})
                    </span>
                    <span className="font-semibold text-slate-900">${item.revenue.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
