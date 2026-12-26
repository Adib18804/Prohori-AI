import { useCallback, useEffect, useState } from 'react';
import {
  AreaChart,
  Area,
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
import { Activity, AlertCircle, Clock, Radio, RefreshCw, Zap } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

interface RequestMetricsData {
  days: number;
  total_requests: number;
  protected_chat_requests: number;
  gateway_api_requests: number;
  requests_today: number;
  avg_latency_ms: number;
  error_rate_pct: number;
  daily_requests: Array<{ date: string; label: string; count: number; requests: number }>;
  verdict_breakdown: Record<string, number>;
  agent_latency: Array<{ agent: string; latency: number }>;
}

const VERDICT_COLORS: Record<string, string> = {
  ALLOW: '#0f766e',
  REDACT: '#d97706',
  BLOCK: '#e11d48',
};

export default function RequestsTab() {
  const { token, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'7' | '30' | '90'>('7');
  const [data, setData] = useState<RequestMetricsData | null>(null);
  const [error, setError] = useState('');

  const fetchMetrics = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/metrics/requests?days=${timeRange}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        setError('Session expired. Please sign in again.');
        return;
      }
      if (!res.ok) throw new Error('Failed to load request telemetry.');
      const json: RequestMetricsData = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load request telemetry.');
    } finally {
      setLoading(false);
    }
  }, [token, timeRange, logout]);

  useEffect(() => {
    void fetchMetrics();
  }, [fetchMetrics]);

  const verdictEntries = Object.entries(data?.verdict_breakdown || {})
    .filter(([, val]) => val > 0)
    .map(([name, value]) => ({
      name,
      value,
      color: VERDICT_COLORS[name] || '#64748b',
    }));

  const verdictTotal = verdictEntries.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-6 text-slate-900 sm:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">
            Traffic &amp; Latency Analytics
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Requests
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              <Radio className="h-3 w-3 animate-pulse" /> LIVE DATA
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Monitor protected chat &amp; Security API throughput, verdict ratios, and agent pipeline latency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-9 items-center rounded-xl border border-stone-200 bg-white p-1 shadow-2xs">
            {(['7', '30', '90'] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setTimeRange(days)}
                className={`h-7 rounded-lg px-3 text-xs font-semibold transition-all ${
                  timeRange === days
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-stone-50 hover:text-slate-900'
                }`}
              >
                {days} days
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void fetchMetrics()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-slate-600 shadow-2xs transition hover:border-teal-300 hover:text-teal-800"
            aria-label="Refresh request telemetry"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: `Total Requests (${timeRange}d)`,
            value: (data?.total_requests ?? 0).toLocaleString(),
            sub: `${data?.protected_chat_requests ?? 0} chat · ${data?.gateway_api_requests ?? 0} API`,
            icon: Activity,
            tone: 'bg-teal-50 text-teal-700 border-teal-200',
          },
          {
            title: 'Requests Today',
            value: (data?.requests_today ?? 0).toLocaleString(),
            sub: 'Screened since 00:00 UTC',
            icon: Zap,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          },
          {
            title: 'Avg Screening Latency',
            value: data?.avg_latency_ms ? `${data.avg_latency_ms} ms` : '—',
            sub: 'Fast-lane triage & screening',
            icon: Clock,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
          },
          {
            title: 'Audit Error Rate',
            value: `${data?.error_rate_pct ?? 0}%`,
            sub: `Across last ${timeRange} days`,
            icon: AlertCircle,
            tone:
              (data?.error_rate_pct ?? 0) > 2
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-amber-50 text-amber-700 border-amber-200',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {card.title}
                </span>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {loading && !data ? '…' : card.value}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Daily Requests Area Chart */}
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Requests Per Day</h2>
              <p className="text-xs text-slate-500">Protected prompts processed over the last {timeRange} days</p>
            </div>
          </div>

          <ResponsiveContainer width="100%" height={290}>
            <AreaChart data={data?.daily_requests || []}>
              <defs>
                <linearGradient id="prohoriTealFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0f766e" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#0f766e" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#e7e5e4' }}
              />
              <YAxis
                allowDecimals={false}
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  border: '1px solid #e7e5e4',
                  borderRadius: '12px',
                  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
                  fontSize: '12px',
                  color: '#0f172a',
                }}
              />
              <Area
                type="monotone"
                dataKey="requests"
                name="Prompts"
                stroke="#0f766e"
                strokeWidth={2.5}
                fill="url(#prohoriTealFill)"
                dot={{ fill: '#0f766e', r: 3, strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#0f766e', stroke: '#ffffff', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Verdict Distribution Donut */}
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Verdict Distribution</h2>
          <p className="mb-4 text-xs text-slate-500">Breakdown of ALLOW, REDACT, and BLOCK outcomes</p>

          {verdictTotal === 0 ? (
            <div className="flex h-[240px] items-center justify-center text-xs text-slate-400">
              No verdicts recorded in this time window.
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={205}>
                <PieChart>
                  <Pie
                    data={verdictEntries}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={84}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {verdictEntries.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e7e5e4',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="mt-2 space-y-2 border-t border-stone-100 pt-3">
                {verdictEntries.map((item) => {
                  const pct = verdictTotal > 0 ? ((item.value / verdictTotal) * 100).toFixed(1) : '0.0';
                  return (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {item.value.toLocaleString()}{' '}
                        <span className="font-normal text-slate-400">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Agent Latency Bar Chart */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Average Latency Per Agent</h2>
            <p className="text-xs text-slate-500">
              Measured processing time (milliseconds) for Triage, Prosecutor, Defender, and Judge agents.
            </p>
          </div>
          <span className="rounded-full border border-stone-200 bg-[#fbfaf8] px-3 py-1 text-xs font-medium text-slate-600">
            Unit: ms
          </span>
        </div>

        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data?.agent_latency || []} barSize={46}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
            <XAxis
              dataKey="agent"
              stroke="#64748b"
              tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
              tickLine={false}
              axisLine={{ stroke: '#e7e5e4' }}
            />
            <YAxis
              stroke="#64748b"
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              formatter={(value: number) => [`${value} ms`, 'Avg Latency']}
              contentStyle={{
                backgroundColor: '#ffffff',
                border: '1px solid #e7e5e4',
                borderRadius: '12px',
                fontSize: '12px',
              }}
            />
            <Bar dataKey="latency" name="Avg Latency" fill="#0f766e" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
