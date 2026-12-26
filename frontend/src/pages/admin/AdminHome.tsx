import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Zap,
  Shield,
  Clock,
  User,
  Ban,
  ChevronRight,
  RefreshCw,
  Radio,
  X,
  CheckCircle,
  XCircle,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';
import UserHoverCard from '@/components/ui/UserHoverCard';

const API_BASE = API_BASE_URL;

interface Alert {
  id: string;
  user_id: string;
  user_email: string;
  username: string;
  prompt: string;
  attack_type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  verdict: string;
  incident_type: string;
  status: string;
  timestamp: string | null;
}

interface Toast {
  id: number;
  type: 'success' | 'error';
  message: string;
}

interface QuickBanModalState {
  open: boolean;
  alert: Alert | null;
}

function severityStyle(level: string) {
  switch (level) {
    case 'CRITICAL':
      return {
        badge: 'bg-rose-50 text-rose-800 border-rose-200',
        dot: 'bg-rose-500',
      };
    case 'HIGH':
      return {
        badge: 'bg-amber-50 text-amber-800 border-amber-200',
        dot: 'bg-amber-500',
      };
    default:
      return {
        badge: 'bg-stone-100 text-slate-700 border-stone-200',
        dot: 'bg-slate-400',
      };
  }
}

function formatRelativeTime(ts: string | null): string {
  if (!ts) return 'Unknown';
  const diff = Date.now() - new Date(ts).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(ts).toLocaleDateString();
}

function formatAttackType(raw: string): string {
  if (!raw) return 'Unknown';
  return raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function ToastList({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed right-5 top-5 z-[9999] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            t.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {t.type === 'success' ? (
            <CheckCircle className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="ml-2 opacity-60 transition hover:opacity-100"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

interface QuickBanModalProps {
  state: QuickBanModalState;
  token: string;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

function QuickBanModal({ state, token, onClose, onSuccess, onError }: QuickBanModalProps) {
  const [mode, setMode] = useState<'24h' | 'permanent'>('24h');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (state.open && state.alert) {
      setReason(`Suspended for ${formatAttackType(state.alert.attack_type)} (${state.alert.risk_level}).`);
      setMode('24h');
    }
  }, [state.open, state.alert]);

  if (!state.open || !state.alert) return null;

  const handleBan = async () => {
    setLoading(true);
    try {
      const body =
        mode === 'permanent'
          ? { permanent: true, reason }
          : { duration_hours: 24, reason };

      const res = await fetch(`${API_BASE}/admin/users/${state.alert!.user_id}/ban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        onSuccess(`${state.alert!.username} suspended (${mode === 'permanent' ? 'permanent' : '24h'}).`);
        onClose();
      } else {
        const err = await res.json().catch(() => ({}));
        onError(err.detail || 'Failed to suspend user.');
      }
    } catch {
      onError('Network error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-rose-600" />
            <span className="text-sm font-bold text-slate-900">Quick Suspend</span>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-stone-100" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900">
            <span className="font-semibold">{state.alert.user_email}</span> · {formatAttackType(state.alert.attack_type)}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('24h')}
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                mode === '24h'
                  ? 'border-orange-300 bg-orange-50 text-orange-900'
                  : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
              }`}
            >
              24 Hours
            </button>
            <button
              type="button"
              onClick={() => setMode('permanent')}
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                mode === 'permanent'
                  ? 'border-rose-300 bg-rose-50 text-rose-900'
                  : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
              }`}
            >
              Permanent
            </button>
          </div>

          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            placeholder="Reason…"
          />

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-stone-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="button"
              id="quick-ban-confirm-btn"
              onClick={handleBan}
              disabled={loading}
              className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
            >
              {loading ? 'Suspending…' : 'Confirm Suspend'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminHome() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [quickBanModal, setQuickBanModal] = useState<QuickBanModalState>({
    open: false,
    alert: null,
  });
  const prevAlertIdsRef = useRef<Set<string>>(new Set());

  const addToast = useCallback((type: Toast['type'], message: string) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchAlerts = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/admin/alerts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const incoming: Alert[] = Array.isArray(data.alerts) ? data.alerts : [];
      prevAlertIdsRef.current = new Set(incoming.map((a) => a.id));
      setAlerts(incoming);
      setLastUpdated(new Date());
    } catch {
      // Keep last known alerts on transient poll failure.
    } finally {
      setAlertsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchAlerts();
    const interval = setInterval(fetchAlerts, 10000);
    return () => clearInterval(interval);
  }, [fetchAlerts]);

  const criticalCount = alerts.filter((a) => a.risk_level === 'CRITICAL').length;
  const highCount = alerts.filter((a) => a.risk_level === 'HIGH').length;

  return (
    <>
      <ToastList toasts={toasts} onDismiss={dismissToast} />
      <QuickBanModal
        state={quickBanModal}
        token={token || ''}
        onClose={() => setQuickBanModal({ open: false, alert: null })}
        onSuccess={(msg) => addToast('success', msg)}
        onError={(msg) => addToast('error', msg)}
      />

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-6 sm:px-8">
        {/* Live Threat Alerts */}
        <section
          aria-labelledby="live-alerts-heading"
          className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"
        >
          <div className="flex flex-col gap-3 border-b border-stone-200 bg-[#fafaf8] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-200">
                <AlertTriangle className="h-4.5 w-4.5" />
              </div>
              <div>
                <h1 id="live-alerts-heading" className="flex items-center gap-2 text-base font-bold text-slate-900">
                  Live Threat Alerts
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    <Radio className="h-2.5 w-2.5 animate-pulse" /> LIVE
                  </span>
                </h1>
                <p className="text-xs text-slate-500">
                  Recent high-risk blocked requests · refreshes every 10s
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {criticalCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800">
                  {criticalCount} Critical
                </span>
              )}
              {highCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                  {highCount} High
                </span>
              )}
              <button
                type="button"
                id="refresh-alerts-btn"
                onClick={() => {
                  setAlertsLoading(true);
                  void fetchAlerts();
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-slate-600 transition hover:bg-stone-50 hover:text-slate-900"
                aria-label="Refresh alerts"
              >
                <RefreshCw className={`h-4 w-4 ${alertsLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="divide-y divide-stone-100">
            {alertsLoading && alerts.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                <RefreshCw className="h-4 w-4 animate-spin" /> Loading alerts…
              </div>
            ) : alerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <Shield className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-slate-800">No active high-risk alerts</p>
                <p className="text-xs text-slate-500">Monitoring continues in the background.</p>
              </div>
            ) : (
              alerts.map((alert) => {
                const style = severityStyle(alert.risk_level);
                return (
                  <div
                    key={alert.id}
                    className="flex flex-col gap-3 px-5 py-3.5 transition hover:bg-stone-50/70 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.badge}`}>
                            {alert.risk_level}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {formatAttackType(alert.attack_type)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                            <Clock className="h-3 w-3" /> {formatRelativeTime(alert.timestamp)}
                          </span>
                        </div>
                        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-slate-600">
                          <User className="h-3 w-3 shrink-0 text-slate-400" />
                          <UserHoverCard
                            username={alert.username || alert.user_email}
                            email={alert.user_email}
                            role="user"
                            meta={[
                              { label: 'Risk Level', value: alert.risk_level },
                              { label: 'Attack Type', value: formatAttackType(alert.attack_type) },
                            ]}
                            hint="Click to open user moderation controls →"
                          >
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/users?q=${encodeURIComponent(alert.user_email)}`)}
                              className="font-semibold text-slate-800 transition-colors hover:text-teal-800"
                            >
                              {alert.user_email}
                            </button>
                          </UserHoverCard>
                          <span className="text-slate-300">·</span>
                          <span className="truncate" title={alert.prompt}>
                            {alert.prompt}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        id={`take-action-${alert.id}`}
                        onClick={() => navigate(`/admin/users?q=${encodeURIComponent(alert.user_email)}`)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100"
                      >
                        Take Action <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        id={`quick-ban-${alert.id}`}
                        onClick={() => setQuickBanModal({ open: true, alert })}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                      >
                        <Ban className="h-3.5 w-3.5" /> Ban
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {lastUpdated && (
            <div className="flex items-center justify-between border-t border-stone-100 bg-[#fafaf8] px-5 py-2.5 text-[11px] text-slate-500">
              <span>Last updated: {lastUpdated.toLocaleTimeString()}</span>
              <span>Showing up to 10 recent HIGH/CRITICAL incidents</span>
            </div>
          )}
        </section>

        {/* Quick Navigation */}
        <section aria-label="Quick navigation">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Control Center
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                id: 'nav-users',
                icon: User,
                title: 'User Management',
                desc: 'View, warn, suspend, and restore users.',
                href: '/admin/users',
                tone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
              },
              {
                id: 'nav-api-keys',
                icon: KeyRound,
                title: 'API Keys & Tenants',
                desc: 'Track keys, usage, and monthly quotas.',
                href: '/admin/api-keys',
                tone: 'bg-teal-50 text-teal-700 border-teal-200',
              },
              {
                id: 'nav-attacks',
                icon: Shield,
                title: 'Attack Patterns',
                desc: 'Analyze threat classifications.',
                href: '/admin/attacks',
                tone: 'bg-amber-50 text-amber-700 border-amber-200',
              },
              {
                id: 'nav-requests',
                icon: Zap,
                title: 'Request Log',
                desc: 'Inspect all protected requests.',
                href: '/admin/requests',
                tone: 'bg-sky-50 text-sky-700 border-sky-200',
              },
            ].map((card) => (
              <button
                key={card.id}
                type="button"
                id={card.id}
                onClick={() => navigate(card.href)}
                className="group flex items-center gap-3.5 rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${card.tone}`}>
                  <card.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900">{card.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500">{card.desc}</div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-700" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
