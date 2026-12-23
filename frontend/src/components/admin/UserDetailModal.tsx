import { useEffect, useState } from 'react';
import { X, Mail, Shield, Calendar, Activity, AlertTriangle, Ban, RotateCcw, Clock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

interface HistoryEvent {
  id: string;
  event_type: string;
  reason?: string | null;
  duration?: string | null;
  permanent?: boolean | null;
  banned_until?: string | null;
  issued_by?: string | null;
  created_at?: string | null;
}

interface AdminUser {
  id: string;
  email: string;
  username: string;
  role: string;
  plan_code: string;
  monthly_debate_count: number;
  free_uses_used?: number;
  created_at: string;
  last_login: string | null;
  is_active: boolean;
  warnings_count?: number;
  banned_until?: string | null;
  ban_reason?: string | null;
  total_violations?: number;
}

interface UserDetailModalProps<T extends AdminUser = AdminUser> {
  isOpen: boolean;
  onClose: () => void;
  user: T | null;
  onWarn?: (user: T) => void;
  onBan?: (user: T) => void;
  onRestore?: (user: T) => void;
}

function eventMeta(event: HistoryEvent) {
  if (event.event_type === 'admin.user.warn') {
    return {
      label: 'Warning issued',
      className: 'border-amber-200 bg-amber-50 text-amber-950',
      badge: 'bg-amber-100 text-amber-900',
    };
  }
  if (event.event_type === 'admin.user.unban') {
    return {
      label: 'Account restored',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-950',
      badge: 'bg-emerald-100 text-emerald-900',
    };
  }
  if (event.permanent) {
    return {
      label: 'Permanent suspension',
      className: 'border-red-200 bg-red-50 text-red-950',
      badge: 'bg-red-100 text-red-900',
    };
  }
  return {
    label: `Temporary suspension${event.duration ? ` (${event.duration})` : ''}`,
    className: 'border-orange-200 bg-orange-50 text-orange-950',
    badge: 'bg-orange-100 text-orange-900',
  };
}

export default function UserDetailModal<T extends AdminUser = AdminUser>({
  isOpen,
  onClose,
  user,
  onWarn,
  onBan,
  onRestore,
}: UserDetailModalProps<T>) {
  const { token } = useAuth();
  const [history, setHistory] = useState<HistoryEvent[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !user || !token) return;
    let active = true;
    setHistoryLoading(true);
    fetch(`${API_BASE_URL}/admin/users/${user.id}/history`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : { history: [] }))
      .then((data) => {
        if (active) setHistory(Array.isArray(data.history) ? data.history : []);
      })
      .catch(() => {
        if (active) setHistory([]);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, user, token]);

  if (!isOpen || !user) return null;

  const isBanned = Boolean(user.banned_until && new Date(user.banned_until) > new Date());
  const isPermanent = Boolean(user.banned_until && new Date(user.banned_until).getFullYear() >= 9999);

  return (
    <div
      className="fixed inset-0 z-[9000] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-detail-title"
    >
      <div className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]" onClick={onClose} />

      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-stone-200 bg-white text-slate-900 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-6 py-4">
          <h2 id="user-detail-title" className="text-lg font-bold text-slate-900">
            User details
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-stone-100 hover:text-slate-900"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-5 p-6">
          {/* Profile Section */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-xl font-bold text-white">
              {user.username?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-lg font-bold text-slate-900">{user.username}</h3>
              <p className="truncate text-sm text-slate-600">{user.email}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-800 border border-indigo-200">
                  {user.role.replace('_', ' ')}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                    isBanned
                      ? isPermanent
                        ? 'border-red-200 bg-red-50 text-red-800'
                        : 'border-orange-200 bg-orange-50 text-orange-800'
                      : user.is_active
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-stone-200 bg-stone-100 text-slate-700'
                  }`}
                >
                  {isBanned
                    ? isPermanent
                      ? 'Permanently suspended'
                      : 'Temporarily suspended'
                    : user.is_active
                    ? 'Active'
                    : 'Inactive'}
                </span>
              </div>
            </div>
          </div>

          {isBanned && user.ban_reason && (
            <div
              className={`rounded-xl border p-4 text-sm ${
                isPermanent
                  ? 'border-red-200 bg-red-50 text-red-950'
                  : 'border-orange-200 bg-orange-50 text-orange-950'
              }`}
            >
              <p className="font-semibold">
                {isPermanent ? 'Permanent suspension reason' : 'Temporary suspension reason'}
              </p>
              <p className="mt-1 break-words">{user.ban_reason}</p>
              {!isPermanent && user.banned_until && (
                <p className="mt-1 text-xs opacity-80">
                  Ends: {new Date(user.banned_until).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {/* Info Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-stone-200 bg-[#f7f6f2] p-3.5">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Mail className="h-3.5 w-3.5" /> User ID
              </div>
              <p className="break-all font-mono text-xs text-slate-800">{user.id}</p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-[#f7f6f2] p-3.5">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Calendar className="h-3.5 w-3.5" /> Member since
              </div>
              <p className="text-sm font-medium text-slate-900">
                {new Date(user.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-[#f7f6f2] p-3.5">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Activity className="h-3.5 w-3.5" /> Last login
              </div>
              <p className="text-sm font-medium text-slate-900">
                {user.last_login ? new Date(user.last_login).toLocaleString() : 'Never'}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-[#f7f6f2] p-3.5">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Shield className="h-3.5 w-3.5" /> Plan
              </div>
              <p className="text-sm font-medium capitalize text-slate-900">{user.plan_code || 'free'}</p>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-stone-200 bg-white p-4">
            <div>
              <div className="text-2xl font-bold text-slate-900">{user.monthly_debate_count || 0}</div>
              <div className="text-xs text-slate-500">Monthly checks</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-700">{user.warnings_count || 0}</div>
              <div className="text-xs text-slate-500">Warnings</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-red-700">{user.total_violations || 0}</div>
              <div className="text-xs text-slate-500">Violations</div>
            </div>
          </div>

          {/* Account History */}
          <div>
            <h4 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Clock className="h-4 w-4 text-teal-700" /> Account status history
            </h4>
            {historyLoading ? (
              <div className="rounded-xl border border-stone-200 bg-[#f7f6f2] p-4 text-center text-sm text-slate-500">
                Loading history…
              </div>
            ) : history.length === 0 ? (
              <div className="rounded-xl border border-stone-200 bg-[#f7f6f2] p-4 text-center text-sm text-slate-500">
                No warnings, suspensions, or restorations recorded yet.
              </div>
            ) : (
              <ul className="space-y-2">
                {history.map((ev) => {
                  const meta = eventMeta(ev);
                  return (
                    <li key={ev.id} className={`rounded-xl border p-3.5 text-sm ${meta.className}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.badge}`}>
                          {meta.label}
                        </span>
                        <span className="text-xs opacity-75">
                          {ev.created_at ? new Date(ev.created_at).toLocaleString() : '—'}
                        </span>
                      </div>
                      {ev.reason && <p className="mt-2 break-words">{ev.reason}</p>}
                      {ev.issued_by && (
                        <p className="mt-1 text-xs opacity-75">By: {ev.issued_by}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="sticky bottom-0 flex flex-wrap gap-2.5 border-t border-stone-200 bg-[#fbfaf8] px-6 py-4">
          {onWarn && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onWarn(user);
              }}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-sm font-semibold text-amber-900 transition hover:bg-amber-100"
            >
              <AlertTriangle className="h-4 w-4" /> Warn
            </button>
          )}
          {onBan && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onBan(user);
              }}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-sm font-semibold text-red-900 transition hover:bg-red-100"
            >
              <Ban className="h-4 w-4" /> Suspend
            </button>
          )}
          {(isBanned || !user.is_active) && onRestore && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRestore(user);
              }}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100"
            >
              <RotateCcw className="h-4 w-4" /> Restore
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
