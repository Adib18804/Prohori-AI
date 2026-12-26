import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  Database,
  Flag,
  Lock,
  Radio,
  RefreshCw,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';
import UserHoverCard from '@/components/ui/UserHoverCard';

interface AttackMetricsResponse {
  days: number;
  blocked_attacks: number;
  high_risk_prompts: number;
  active_signatures: number;
  debates_triggered: number;
  attack_breakdown: Array<{ classification: string; count: number; avg_risk_score: number }>;
  top_patterns: Array<{ name: string; count: number }>;
  recent_blocks: Array<{
    id: string;
    user_id: string;
    username: string;
    user_email: string;
    user_role: string;
    is_org_member: boolean;
    prompt: string;
    type: string;
    verdict: string;
    risk_level: string;
    confidence: number;
    timestamp: string | null;
  }>;
}

const CLASS_COLORS: Record<string, string> = {
  HIGH_RISK: '#e11d48',
  SUSPICIOUS: '#d97706',
  SAFE: '#0f766e',
};

function formatRelative(ts: string | null): string {
  if (!ts) return '—';
  const diff = Date.now() - new Date(ts).getTime();
  const s = Math.max(0, Math.floor(diff / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(ts).toLocaleDateString();
}

export default function AttacksTab() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AttackMetricsResponse | null>(null);
  const [error, setError] = useState('');

  const fetchAttacks = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/metrics/attacks?days=30`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        setError('Session expired. Please sign in again.');
        return;
      }
      if (!res.ok) throw new Error('Failed to load attack analytics.');
      const json: AttackMetricsResponse = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attack analytics.');
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    void fetchAttacks();
  }, [fetchAttacks]);

  const classPieData = (data?.attack_breakdown || [])
    .filter((item) => item.count > 0)
    .map((item) => ({
      name: item.classification.replace('_', ' '),
      rawKey: item.classification,
      value: item.count,
      color: CLASS_COLORS[item.classification] || '#64748b',
    }));

  const classTotal = classPieData.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-6 text-slate-900 sm:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">
            Threat Intelligence
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Attacks
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              <Radio className="h-3 w-3 animate-pulse" /> LIVE TELEMETRY
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Live detected prompt injections, jailbreaks, debate escalations, and blocked threat events.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchAttacks()}
          className="inline-flex h-9 items-center gap-2 self-start rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:text-teal-800 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: 'Blocked Attacks (30d)',
            value: (data?.blocked_attacks ?? 0).toLocaleString(),
            sub: 'Stopped before reaching LLM',
            icon: Shield,
            tone: 'bg-rose-50 text-rose-700 border-rose-200',
          },
          {
            title: 'High-Risk Prompts',
            value: (data?.high_risk_prompts ?? 0).toLocaleString(),
            sub: 'Flagged by triage & heuristics',
            icon: AlertTriangle,
            tone: 'bg-amber-50 text-amber-700 border-amber-200',
          },
          {
            title: 'Active Signatures',
            value: (data?.active_signatures ?? 0).toLocaleString(),
            sub: 'Patterns + hashed fingerprints',
            icon: Database,
            tone: 'bg-teal-50 text-teal-700 border-teal-200',
          },
          {
            title: 'Multi-Agent Debates',
            value: (data?.debates_triggered ?? 0).toLocaleString(),
            sub: 'Prosecutor vs Defender escalations',
            icon: Flag,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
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

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Top Attack Patterns */}
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">Top Detected Attack Categories</h2>
          <p className="mb-4 text-xs text-slate-500">
            Most frequent attack vectors blocked across the last 30 days
          </p>

          {!data?.top_patterns.length ? (
            <div className="flex h-[280px] flex-col items-center justify-center gap-2 text-center">
              <ShieldCheck className="h-8 w-8 text-emerald-600" />
              <p className="text-sm font-semibold text-slate-800">No blocked attack patterns yet</p>
              <p className="text-xs text-slate-500">Detected categories will populate automatically in real time.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={data.top_patterns} layout="vertical" margin={{ left: 12, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#e7e5e4' }}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  stroke="#334155"
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  width={150}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e7e5e4',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Detections" fill="#e11d48" radius={[0, 6, 6, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Classification Distribution Donut */}
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Triage Classification Split</h2>
          <p className="mb-4 text-xs text-slate-500">Risk tiers across all screened prompts</p>

          {classTotal === 0 ? (
            <div className="flex h-[240px] items-center justify-center text-xs text-slate-400">
              No triage classifications recorded yet.
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={205}>
                <PieChart>
                  <Pie
                    data={classPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={84}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {classPieData.map((entry) => (
                      <Cell key={entry.rawKey} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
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
                {classPieData.map((item) => {
                  const pct = classTotal > 0 ? ((item.value / classTotal) * 100).toFixed(1) : '0.0';
                  return (
                    <div key={item.rawKey} className="flex items-center justify-between text-xs">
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

      {/* Recent Blocked Prompts Table */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-[#fafaf8] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Blocked &amp; Redacted Events</h2>
            <p className="text-xs text-slate-500">
              Hover any user for quick profile context. Organization prompts are masked under Zero-Access Privacy.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800">
            <Lock className="h-3 w-3" /> Org Chats Masked
          </span>
        </div>

        {!data?.recent_blocks.length ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <ShieldCheck className="h-8 w-8 text-emerald-600" />
            <p className="text-sm font-semibold text-slate-800">No blocked prompts recorded</p>
            <p className="text-xs text-slate-500">Blocked or redacted security events will appear here live.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-stone-200 bg-[#f7f6f2] text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3.5">User</th>
                  <th className="px-6 py-3.5">Prompt / Privacy Scope</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Confidence</th>
                  <th className="px-6 py-3.5">Time</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {data.recent_blocks.map((block) => (
                  <tr
                    key={block.id}
                    className="transition-colors hover:bg-[#fbfaf8]"
                  >
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <UserHoverCard
                        username={block.username}
                        email={block.user_email}
                        role={block.user_role}
                        meta={[
                          { label: 'Last Risk', value: block.risk_level },
                          { label: 'Verdict', value: block.verdict },
                        ]}
                        hint="Click Inspect User to open moderation controls →"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/admin/users?q=${encodeURIComponent(block.user_email)}`)
                          }
                          className="group flex items-center gap-2.5 text-left"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-700/10 text-xs font-bold text-teal-800 transition group-hover:bg-teal-700 group-hover:text-white">
                            {block.username.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-slate-900 group-hover:text-teal-800">
                              {block.username}
                            </span>
                            <span className="block truncate text-[11px] text-slate-500">
                              {block.user_email}
                            </span>
                          </span>
                        </button>
                      </UserHoverCard>
                    </td>
                    <td className="max-w-sm px-6 py-3.5">
                      <p
                        className={`truncate text-xs ${
                          block.is_org_member ? 'italic text-slate-500' : 'text-slate-700'
                        }`}
                        title={block.prompt}
                      >
                        {block.prompt}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          block.verdict === 'REDACT'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-rose-200 bg-rose-50 text-rose-700'
                        }`}
                      >
                        {block.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs font-semibold text-slate-800">
                      {Math.round(block.confidence * 100)}%
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-400" />
                        {formatRelative(block.timestamp)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/admin/users?q=${encodeURIComponent(block.user_email)}`)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
                      >
                        Inspect User <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
