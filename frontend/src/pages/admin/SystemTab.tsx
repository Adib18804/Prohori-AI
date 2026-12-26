import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  DollarSign,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

interface ProviderStatus {
  name: string;
  configured: boolean;
  role: string;
}

interface RecentError {
  id: string;
  timestamp: string | null;
  level: string;
  service: string;
  message: string;
  risk_level: string;
}

interface SystemHealthResponse {
  database: 'healthy' | 'unhealthy';
  db_latency_ms: number;
  api_status: string;
  providers: ProviderStatus[];
  providers_configured: number;
  rag?: {
    enabled: boolean;
    provider: string;
    model: string;
    dimensions: number;
    patterns_count: number;
    embeddings_count: number;
  };
  total_users: number;
  total_organizations: number;
  active_sessions_24h: number;
  requests_24h: number;
  error_rate_24h: number;
  errors_24h: number;
  cost_30d_usd: number;
  uptime_seconds: number;
  recent_errors: RecentError[];
  timestamp: string;
}

function formatUptime(seconds: number): string {
  if (!seconds || seconds < 0) return '0m';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${seconds % 60}s`;
}

function formatTimestamp(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function SystemTab() {
  const { token, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [runningDiag, setRunningDiag] = useState(false);
  const [health, setHealth] = useState<SystemHealthResponse | null>(null);
  const [apiPingMs, setApiPingMs] = useState<number | null>(null);
  const [diagBanner, setDiagBanner] = useState<string>('');
  const [error, setError] = useState<string>('');

  const fetchHealth = useCallback(
    async (isManualDiagnostic = false) => {
      if (!token) return;
      if (isManualDiagnostic) {
        setRunningDiag(true);
        setDiagBanner('');
      } else {
        setLoading(true);
      }
      setError('');
      const t0 = performance.now();
      try {
        const res = await fetch(`${API_BASE_URL}/admin/system/health`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const elapsed = Math.round(performance.now() - t0);
        if (res.status === 401) {
          logout();
          setError('Session expired. Please sign in again.');
          return;
        }
        if (!res.ok) {
          throw new Error('Could not reach system health telemetry.');
        }
        const data: SystemHealthResponse = await res.json();
        setHealth(data);
        setApiPingMs(elapsed);
        if (isManualDiagnostic) {
          setDiagBanner(
            `Diagnostic complete — API responded in ${elapsed}ms, PostgreSQL ping ${data.db_latency_ms}ms, ${data.providers_configured}/${data.providers.length} AI providers configured.`
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load system health.');
      } finally {
        setLoading(false);
        setRunningDiag(false);
      }
    },
    [token, logout]
  );

  useEffect(() => {
    void fetchHealth(false);
    const interval = setInterval(() => void fetchHealth(false), 30000);
    return () => clearInterval(interval);
  }, [fetchHealth]);

  if (loading && !health) {
    return (
      <div className="mx-auto flex h-96 max-w-7xl items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-5 py-3.5 text-sm font-medium text-slate-600 shadow-xs">
          <RefreshCw className="h-4 w-4 animate-spin text-teal-700" />
          Checking live infrastructure health...
        </div>
      </div>
    );
  }

  const dbHealthy = health?.database === 'healthy';
  const providersConfigured = health?.providers_configured ?? 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6 text-slate-900">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-700">
            Infrastructure Telemetry
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
            System Health
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              <Radio className="h-3 w-3 animate-pulse" /> LIVE
            </span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time database connectivity, AI provider readiness, runtime uptime, and platform error logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {health?.timestamp && (
            <span className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-slate-500">
              Updated {formatTimestamp(health.timestamp)}
            </span>
          )}
          <button
            type="button"
            disabled={runningDiag}
            onClick={() => void fetchHealth(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-teal-800 hover:shadow-md disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${runningDiag ? 'animate-spin' : ''}`} />
            {runningDiag ? 'Running Diagnostic...' : 'Run Diagnostic'}
          </button>
        </div>
      </div>

      {diagBanner && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-teal-200 bg-teal-50/80 px-4 py-3 text-sm font-medium text-teal-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
          <span>{diagBanner}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Core Service Health Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: 'Backend API',
            status: health?.api_status === 'healthy' ? 'Operational' : 'Degraded',
            ok: health?.api_status === 'healthy',
            metricLabel: 'Round-Trip Ping',
            metricValue: apiPingMs != null ? `${apiPingMs} ms` : '—',
            subLabel: 'Runtime',
            subValue: 'FastAPI · Uvicorn',
            icon: Server,
          },
          {
            title: 'PostgreSQL + pgvector',
            status: dbHealthy ? 'Connected' : 'Unreachable',
            ok: dbHealthy,
            metricLabel: 'DB Ping Latency',
            metricValue: health ? `${health.db_latency_ms} ms` : '—',
            subLabel: 'Storage',
            subValue: 'Supabase Managed',
            icon: Database,
          },
          {
            title: 'AI Security Providers',
            status: providersConfigured > 0 ? `${providersConfigured} Active` : 'Not Configured',
            ok: providersConfigured > 0,
            metricLabel: 'Configured Pools',
            metricValue: `${providersConfigured} / ${health?.providers.length ?? 4}`,
            subLabel: 'Routing',
            subValue: 'Fail-Closed Gate',
            icon: Cpu,
          },
          {
            title: 'RAG Attack Memory',
            status: health?.rag?.enabled ? 'Active' : 'Disabled',
            ok: Boolean(health?.rag?.enabled),
            metricLabel: 'pgvector Index',
            metricValue: health?.rag
              ? `${health.rag.embeddings_count} / ${health.rag.patterns_count} vec`
              : '—',
            subLabel: 'Embedding',
            subValue: health?.rag ? health.rag.model : '1536-dim',
            icon: ShieldCheck,
          },
        ].map((svc) => {
          const Icon = svc.icon;
          return (
            <div
              key={svc.title}
              className="group rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{svc.title}</h3>
                  <span
                    className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      svc.ok
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${svc.ok ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    />
                    {svc.status}
                  </span>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#fbfaf8] text-teal-700 transition-colors group-hover:border-teal-200 group-hover:bg-teal-50">
                  <Icon className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-stone-100 pt-3.5">
                <div>
                  <p className="text-[11px] text-slate-500">{svc.metricLabel}</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">{svc.metricValue}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{svc.subLabel}</p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-slate-700">{svc.subValue}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Operational KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Worker Uptime',
            value: formatUptime(health?.uptime_seconds ?? 0),
            note: 'Current backend instance',
            icon: Clock,
            tone: 'bg-teal-50 text-teal-700 border-teal-200',
          },
          {
            label: 'Active Sessions (24h)',
            value: String(health?.active_sessions_24h ?? 0),
            note: `${health?.requests_24h ?? 0} prompts screened today`,
            icon: Activity,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
          },
          {
            label: 'Error Rate (24h)',
            value: `${health?.error_rate_24h ?? 0}%`,
            note: `${health?.errors_24h ?? 0} failed audit events`,
            icon: AlertCircle,
            tone:
              (health?.error_rate_24h ?? 0) > 2
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200',
          },
          {
            label: 'Platform Accounts & Cost',
            value: `$${(health?.cost_30d_usd ?? 0).toFixed(2)}`,
            note: `${health?.total_users ?? 0} users · 30d estimated LLM cost`,
            icon: DollarSign,
            tone: 'bg-amber-50 text-amber-700 border-amber-200',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-xl border ${kpi.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
                {kpi.value}
              </div>
              <p className="mt-1 text-xs text-slate-500">{kpi.note}</p>
            </div>
          );
        })}
      </div>

      {/* Configured LLM Providers Matrix */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900">AI Provider Readiness</h2>
            <p className="text-xs text-slate-500">
              Live server environment status (API keys are never exposed to the browser).
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-teal-700" /> {health?.total_users ?? 0} users
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-teal-700" /> {health?.total_organizations ?? 0} orgs
            </span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(health?.providers || []).map((p) => (
            <div
              key={p.name}
              className="flex items-center justify-between rounded-xl border border-stone-200 bg-[#fbfaf8] px-4 py-3 transition-all duration-150 hover:border-teal-300 hover:bg-white hover:shadow-xs"
            >
              <div className="min-w-0 pr-2">
                <p className="truncate text-sm font-semibold text-slate-900">{p.name}</p>
                <p className="truncate text-xs text-slate-500">{p.role}</p>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  p.configured
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-stone-200 bg-stone-100 text-slate-500'
                }`}
              >
                {p.configured ? 'Configured' : 'Standby'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Live Recent Errors Table */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-stone-200 bg-[#fafaf8] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Platform Errors</h2>
            <p className="text-xs text-slate-500">
              Live failed audit events recorded in PostgreSQL (`audit_events.success = false`).
            </p>
          </div>
          <span className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600">
            {health?.recent_errors.length ?? 0} recent
          </span>
        </div>

        {!health?.recent_errors.length ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800">All systems nominal</p>
            <p className="text-xs text-slate-500">No failed events recorded in recent platform logs.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-stone-200 bg-[#f7f6f2] text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3.5">Timestamp</th>
                  <th className="px-6 py-3.5">Severity</th>
                  <th className="px-6 py-3.5">Event / Service</th>
                  <th className="px-6 py-3.5">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {health.recent_errors.map((ev) => (
                  <tr key={ev.id} className="transition-colors hover:bg-[#fbfaf8]">
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs text-slate-500">
                      {formatTimestamp(ev.timestamp)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-rose-700">
                        {ev.risk_level || ev.level}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 font-semibold text-slate-800">
                      {ev.service}
                    </td>
                    <td className="max-w-md truncate px-6 py-3.5 text-slate-600" title={ev.message}>
                      {ev.message}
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
