import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  KeyRound,
  Lock,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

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

interface FullUserProfile {
  id: string;
  email: string;
  username: string;
  role: string;
  approval_status: string;
  plan_code: string;
  free_uses_used: number;
  free_uses_limit: number;
  monthly_debate_count: number;
  is_active: boolean;
  is_suspended: boolean;
  is_permanent_ban: boolean;
  banned_until?: string | null;
  ban_reason?: string | null;
  warnings_count: number;
  last_warning_at?: string | null;
  total_violations: number;
  created_at?: string | null;
  last_login?: string | null;
}

interface OrgInfo {
  id: string;
  name: string;
  domain?: string | null;
  plan: string;
  org_role: string;
  is_owner: boolean;
  tokens_used: number;
  monthly_token_limit: number;
  joined_at?: string | null;
}

interface GatewayInfo {
  tenant_id: string;
  name: string;
  is_active: boolean;
  monthly_request_limit: number;
  requests_this_month: number;
  active_keys: number;
  total_keys: number;
}

interface UserRequestRow {
  id: string;
  prompt: string;
  is_masked: boolean;
  verdict: string;
  risk_level: string;
  risk_score?: number | null;
  confidence?: number | null;
  attack_types: string[];
  reason: string;
  model_used?: string | null;
  processing_time_ms?: number | null;
  created_at?: string | null;
}

interface ViolationRow {
  id: string;
  prompt: string;
  is_masked: boolean;
  verdict: string;
  risk_level?: string | null;
  attack_types: string[];
  warned: boolean;
  banned: boolean;
  created_at?: string | null;
}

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

interface FullDetailsResponse {
  user: FullUserProfile;
  organization: OrgInfo | null;
  gateway: GatewayInfo | null;
  stats: {
    total_requests: number;
    allowed_count: number;
    blocked_count: number;
    redacted_count: number;
    sessions_count: number;
    violations_count: number;
    active_api_keys: number;
  };
  requests: UserRequestRow[];
  violations: ViolationRow[];
  history: HistoryEvent[];
}

interface UserDetailModalProps<T extends AdminUser = AdminUser> {
  isOpen: boolean;
  onClose: () => void;
  user: T | null;
  onWarn?: (user: T) => void;
  onBan?: (user: T) => void;
  onRestore?: (user: T) => void;
  onUpdated?: () => Promise<void> | void;
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function verdictPillClass(verdict: string): string {
  if (verdict === 'BLOCK') return 'border-rose-200 bg-rose-50 text-rose-700';
  if (verdict === 'REDACT') return 'border-amber-200 bg-amber-50 text-amber-800';
  return 'border-teal-200 bg-teal-50 text-teal-800';
}

function riskPillClass(risk?: string | null): string {
  const r = (risk || '').toUpperCase();
  if (r === 'CRITICAL' || r === 'HIGH') return 'bg-rose-100 text-rose-800';
  if (r === 'MEDIUM') return 'bg-amber-100 text-amber-800';
  return 'bg-stone-100 text-slate-600';
}

function historyEventStyle(ev: HistoryEvent) {
  if (ev.event_type.includes('warn') && !ev.event_type.includes('reset')) {
    return { label: 'Warning Issued', cls: 'border-amber-200 bg-amber-50/70 text-amber-950', badge: 'bg-amber-100 text-amber-900' };
  }
  if (ev.event_type.includes('reset_warnings')) {
    return { label: 'Warnings Cleared', cls: 'border-teal-200 bg-teal-50/60 text-teal-950', badge: 'bg-teal-100 text-teal-900' };
  }
  if (ev.event_type.includes('unban') || ev.event_type.includes('unsuspend')) {
    return { label: 'Account Restored', cls: 'border-emerald-200 bg-emerald-50/70 text-emerald-950', badge: 'bg-emerald-100 text-emerald-900' };
  }
  if (ev.event_type.includes('ban') || ev.event_type.includes('suspend')) {
    return {
      label: ev.permanent ? 'Permanent Suspension' : `Suspension${ev.duration ? ` (${ev.duration})` : ''}`,
      cls: 'border-rose-200 bg-rose-50/70 text-rose-950',
      badge: 'bg-rose-100 text-rose-900',
    };
  }
  return { label: ev.event_type.replace(/\./g, ' '), cls: 'border-stone-200 bg-[#fbfaf8] text-slate-800', badge: 'bg-stone-200 text-slate-700' };
}

export default function UserDetailModal<T extends AdminUser = AdminUser>({
  isOpen,
  onClose,
  user,
  onUpdated,
}: UserDetailModalProps<T>) {
  const { user: authUser, token } = useAuth();
  const [details, setDetails] = useState<FullDetailsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'overview' | 'requests' | 'history'>('overview');
  const [actionBusy, setActionBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Inline governance form state
  const [selectedRole, setSelectedRole] = useState('user');
  const [selectedPlan, setSelectedPlan] = useState('free');
  const [freeLimitInput, setFreeLimitInput] = useState('5');
  const [warnReason, setWarnReason] = useState('');
  const [suspendDuration, setSuspendDuration] = useState<'24' | '72' | '168' | '720' | 'permanent'>('24');
  const [suspendReason, setSuspendReason] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Requests filter
  const [reqSearch, setReqSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'ALL' | 'BLOCK' | 'REDACT' | 'ALLOW'>('ALL');
  const [expandedReqId, setExpandedReqId] = useState<string | null>(null);

  const fetchDetails = useCallback(async () => {
    if (!user?.id || !token) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/users/${user.id}/details`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.detail || 'Could not load user details.');
        return;
      }
      setDetails(json);
      setSelectedRole(json.user.role || 'user');
      setSelectedPlan(json.user.plan_code || 'free');
      setFreeLimitInput(String(json.user.free_uses_limit ?? 5));
    } catch {
      setErrorMsg('Network error loading user details.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, token]);

  useEffect(() => {
    if (isOpen && user?.id) {
      setDrawerTab('overview');
      setStatusMsg('');
      setErrorMsg('');
      setConfirmDelete(false);
      setReqSearch('');
      setVerdictFilter('ALL');
      setExpandedReqId(null);
      void fetchDetails();
    } else if (!isOpen) {
      setDetails(null);
    }
  }, [isOpen, user?.id, fetchDetails]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const filteredRequests = useMemo(() => {
    if (!details) return [];
    const q = reqSearch.trim().toLowerCase();
    return details.requests.filter((r) => {
      if (verdictFilter !== 'ALL' && r.verdict !== verdictFilter) return false;
      if (!q) return true;
      return (
        r.prompt.toLowerCase().includes(q) ||
        (r.reason || '').toLowerCase().includes(q) ||
        r.attack_types.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [details, reqSearch, verdictFilter]);

  if (!isOpen || !user) return null;

  const profile = details?.user;
  const stats = details?.stats;
  const org = details?.organization;
  const gateway = details?.gateway;

  const isSuperAdminViewer = authUser?.role === 'super_admin';
  const isSelf = Boolean(authUser?.id && profile && authUser.id === profile.id);
  const isTargetSuperAdmin = (profile?.role || user.role) === 'super_admin';
  const canModerate = !isSelf && (!isTargetSuperAdmin || isSuperAdminViewer);

  const runAction = async (
    endpoint: string,
    method: 'PATCH' | 'PUT' | 'POST' | 'DELETE',
    body?: Record<string, unknown>,
    closeAfter = false
  ) => {
    if (!token) return;
    setActionBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(typeof json.detail === 'string' ? json.detail : 'Action failed.');
        return;
      }
      setStatusMsg(json.message || 'Updated successfully.');
      if (onUpdated) await onUpdated();
      if (closeAfter) {
        onClose();
      } else {
        await fetchDetails();
      }
    } catch {
      setErrorMsg('Network error performing action.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveRole = () =>
    runAction(`/admin/users/${user.id}/role`, 'PUT', { role: selectedRole });

  const handleSavePlanAndQuota = () => {
    const parsedLimit = parseInt(freeLimitInput, 10);
    if (Number.isNaN(parsedLimit) || parsedLimit < 0) {
      setErrorMsg('Enter a valid non-negative free uses limit.');
      return;
    }
    void runAction(`/admin/users/${user.id}`, 'PATCH', {
      plan_code: selectedPlan,
      free_uses_limit: parsedLimit,
    });
  };

  const handleWarn = () => {
    void runAction(`/admin/users/${user.id}/warn`, 'POST', {
      reason: warnReason.trim() || 'Policy violation warning issued by administrator.',
    });
    setWarnReason('');
  };

  const handleResetWarnings = () =>
    runAction(`/admin/users/${user.id}/reset-warnings`, 'POST');

  const handleSuspend = () => {
    const isPerm = suspendDuration === 'permanent';
    void runAction(`/admin/users/${user.id}/ban`, 'POST', {
      ...(isPerm ? { permanent: true } : { duration_hours: parseInt(suspendDuration, 10) }),
      reason: suspendReason.trim() || 'Suspended by Prohori administrator.',
    });
    setSuspendReason('');
  };

  const handleUnsuspend = () =>
    runAction(`/admin/users/${user.id}/unban`, 'POST', {
      reason: 'Account restored by administrator.',
    });

  const handleDelete = () =>
    runAction(`/admin/users/${user.id}`, 'DELETE', undefined, true);

  return (
    <div
      className="fixed inset-0 z-[9000] flex justify-end bg-slate-900/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-user-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-2xl flex-col border-l border-stone-200 bg-[#fbfaf8] text-slate-900 shadow-2xl">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 bg-white px-5 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white shadow-2xs">
              {(profile?.username || user.username || '?').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="admin-user-drawer-title" className="truncate text-lg font-bold text-slate-900">
                  {profile?.username || user.username}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-teal-800">
                  <ShieldCheck className="h-3 w-3" />
                  {(profile?.role || user.role).replace('_', ' ')}
                </span>
                {profile && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      profile.is_suspended
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {profile.is_suspended
                      ? profile.is_permanent_ban
                        ? 'Permanently Suspended'
                        : 'Suspended'
                      : 'Active'}
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-500">{profile?.email || user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void fetchDetails()}
              disabled={loading}
              title="Refresh user data"
              className="rounded-lg border border-stone-200 bg-white p-2 text-slate-600 transition hover:bg-stone-50 hover:text-slate-900"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close drawer"
              className="rounded-lg border border-stone-200 bg-white p-2 text-slate-600 transition hover:bg-stone-50 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sub-Nav Tabs */}
        <div className="flex items-center gap-1 border-b border-stone-200 bg-white px-5 pt-2">
          {[
            { id: 'overview', label: 'Overview & Controls', icon: UserCog },
            {
              id: 'requests',
              label: `Activity & Requests (${stats?.total_requests ?? 0})`,
              icon: MessageSquare,
            },
            {
              id: 'history',
              label: `Violations & History (${(stats?.violations_count ?? 0) + (details?.history.length ?? 0)})`,
              icon: ShieldAlert,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = drawerTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setDrawerTab(item.id as 'overview' | 'requests' | 'history')}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-teal-700 text-teal-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {statusMsg && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-teal-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
              <span>{statusMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading && !details ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Loading full user profile &amp; governance controls...
            </div>
          ) : !profile || !stats ? (
            <div className="py-12 text-center text-sm text-slate-500">
              User information unavailable.
            </div>
          ) : (
            <>
              {/* 4 Compact KPI Cards */}
              <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-stone-200 bg-white p-3 transition hover:border-teal-300">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Prompts Screened
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-900">{stats.total_requests}</p>
                  <p className="text-[11px] text-slate-500">
                    <span className="text-teal-700">{stats.allowed_count} ok</span> ·{' '}
                    <span className="text-rose-600">{stats.blocked_count} blk</span>
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 bg-white p-3 transition hover:border-teal-300">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Trust Warnings
                  </p>
                  <p
                    className={`mt-1 text-base font-bold ${
                      profile.warnings_count >= 2
                        ? 'text-rose-600'
                        : profile.warnings_count === 1
                        ? 'text-amber-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {profile.warnings_count} / 3
                  </p>
                  <p className="text-[11px] text-slate-500">{profile.total_violations} total flags</p>
                </div>
                <div className="rounded-xl border border-stone-200 bg-white p-3 transition hover:border-teal-300">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Subscription Plan
                  </p>
                  <p className="mt-1 text-base font-bold capitalize text-slate-900">{profile.plan_code}</p>
                  <p className="text-[11px] text-slate-500">
                    {profile.free_uses_used} / {profile.free_uses_limit} free uses
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 bg-white p-3 transition hover:border-teal-300">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {org ? 'Org Tokens' : 'API Keys'}
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-900">
                    {org ? org.tokens_used.toLocaleString() : stats.active_api_keys}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {org ? `of ${org.monthly_token_limit.toLocaleString()}` : `${stats.sessions_count} sessions`}
                  </p>
                </div>
              </div>

              {/* TAB 1: OVERVIEW & GOVERNANCE */}
              {drawerTab === 'overview' && (
                <div className="space-y-4">
                  {/* Profile Identity */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Account Identity &amp; Workspace Context
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                        <Shield className="h-3 w-3" /> Password Protected
                      </span>
                    </div>
                    <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2.5 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-slate-500">User ID</dt>
                        <dd className="break-all font-mono text-[11px] text-slate-700">{profile.id}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Approval Status</dt>
                        <dd className="font-semibold capitalize text-slate-900">{profile.approval_status}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Member Since</dt>
                        <dd className="font-medium text-slate-800">{formatDate(profile.created_at)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Last Login</dt>
                        <dd className="font-medium text-slate-800">{formatDate(profile.last_login)}</dd>
                      </div>
                    </dl>

                    {org && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/60 px-3.5 py-2.5 text-xs">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-teal-700" />
                          <div>
                            <p className="font-semibold text-teal-950">{org.name}</p>
                            <p className="text-[11px] text-teal-800">
                              {org.domain || 'Workspace'} · {org.org_role.replace('_', ' ')}
                            </p>
                          </div>
                        </div>
                        <span className="font-semibold text-teal-900">
                          {org.tokens_used.toLocaleString()} / {org.monthly_token_limit.toLocaleString()} tok
                        </span>
                      </div>
                    )}

                    {gateway && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-[#fbfaf8] px-3.5 py-2.5 text-xs">
                        <div className="flex items-center gap-2">
                          <KeyRound className="h-4 w-4 text-teal-700" />
                          <div>
                            <p className="font-semibold text-slate-900">API Tenant: {gateway.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {gateway.active_keys} active keys · {gateway.requests_this_month.toLocaleString()} /{' '}
                              {gateway.monthly_request_limit.toLocaleString()} req/mo
                            </p>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            gateway.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {gateway.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                    )}

                    {profile.is_suspended && (
                      <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                        <p className="font-semibold">
                          {profile.is_permanent_ban ? 'Permanently Suspended' : 'Currently Suspended'}
                        </p>
                        {profile.ban_reason && <p className="mt-0.5">{profile.ban_reason}</p>}
                        {!profile.is_permanent_ban && profile.banned_until && (
                          <p className="mt-0.5 text-[11px] text-rose-700">
                            Ends: {formatDate(profile.banned_until)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Role Management (Super Admin) */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <UserCog className="h-3.5 w-3.5 text-teal-700" /> Platform Role &amp; Access Level
                    </h3>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <select
                        value={selectedRole}
                        disabled={!isSuperAdminViewer || isTargetSuperAdmin || actionBusy}
                        onChange={(e) => setSelectedRole(e.target.value)}
                        className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 disabled:bg-stone-100 disabled:text-slate-500"
                      >
                        <option value="user">Standard User</option>
                        <option value="client_admin">Client Admin (Organization Admin)</option>
                        <option value="prohori_admin">Prohori Admin (Technical Support)</option>
                        <option value="admin">Admin</option>
                        {isTargetSuperAdmin && <option value="super_admin">Super Admin</option>}
                      </select>
                      <button
                        type="button"
                        disabled={!isSuperAdminViewer || isTargetSuperAdmin || actionBusy || selectedRole === profile.role}
                        onClick={() => void handleSaveRole()}
                        className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40"
                      >
                        Update Role
                      </button>
                    </div>
                    {!isSuperAdminViewer && (
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Only a Super Admin can change platform roles.
                      </p>
                    )}
                  </div>

                  {/* Plan & Quota Control */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Plan Tier &amp; Free Screening Allocation
                    </h3>
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <select
                        value={selectedPlan}
                        disabled={!canModerate || actionBusy}
                        onChange={(e) => setSelectedPlan(e.target.value)}
                        className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                      >
                        <option value="free">Free</option>
                        <option value="student">Student</option>
                        <option value="pro">Pro</option>
                        <option value="business">Business</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={freeLimitInput}
                        disabled={!canModerate || actionBusy}
                        onChange={(e) => setFreeLimitInput(e.target.value)}
                        placeholder="Free uses limit"
                        className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                      />
                      <button
                        type="button"
                        disabled={!canModerate || actionBusy}
                        onClick={handleSavePlanAndQuota}
                        className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                      >
                        Save Plan &amp; Limit
                      </button>
                    </div>
                  </div>

                  {/* Moderation & Lifecycle Controls */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-600" /> Moderation &amp; Account Lifecycle
                    </h3>

                    {!canModerate ? (
                      <p className="mt-2 text-xs text-slate-500">
                        Moderation controls are disabled for your own account or protected super admin accounts.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-3.5">
                        {/* Formal Warning */}
                        <div className="rounded-xl border border-stone-200 bg-[#fbfaf8] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800">
                              Formal Warning ({profile.warnings_count}/3 strikes)
                            </span>
                            {profile.warnings_count > 0 && (
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => void handleResetWarnings()}
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-stone-50"
                              >
                                <RotateCcw className="h-3 w-3" /> Clear Warnings
                              </button>
                            )}
                          </div>
                          <div className="mt-2 flex gap-2">
                            <input
                              type="text"
                              value={warnReason}
                              onChange={(e) => setWarnReason(e.target.value)}
                              placeholder="Reason for warning (notifies user live)..."
                              className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                            />
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={handleWarn}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                            >
                              <AlertTriangle className="h-3 w-3" /> Warn
                            </button>
                          </div>
                        </div>

                        {/* Suspend / Restore */}
                        <div className="rounded-xl border border-stone-200 bg-[#fbfaf8] p-3">
                          <span className="text-xs font-semibold text-slate-800">
                            {profile.is_suspended ? 'Restore Suspended Account' : 'Suspend Account Access'}
                          </span>
                          {profile.is_suspended ? (
                            <div className="mt-2 flex items-center justify-between gap-3">
                              <p className="text-xs text-slate-600">
                                Clear suspension and immediately restore user access.
                              </p>
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => void handleUnsuspend()}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                              >
                                <UserCheck className="h-3.5 w-3.5" /> Restore Account
                              </button>
                            </div>
                          ) : (
                            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                              <select
                                value={suspendDuration}
                                onChange={(e) =>
                                  setSuspendDuration(
                                    e.target.value as '24' | '72' | '168' | '720' | 'permanent'
                                  )
                                }
                                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                              >
                                <option value="24">24 Hours</option>
                                <option value="72">72 Hours</option>
                                <option value="168">7 Days</option>
                                <option value="720">30 Days</option>
                                <option value="permanent">Permanent</option>
                              </select>
                              <input
                                type="text"
                                value={suspendReason}
                                onChange={(e) => setSuspendReason(e.target.value)}
                                placeholder="Suspension reason..."
                                className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={handleSuspend}
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                              >
                                <Ban className="h-3 w-3" /> Suspend
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Danger Zone: Super Admin Delete */}
                        {isSuperAdminViewer && !isTargetSuperAdmin && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
                            <div>
                              <p className="text-xs font-semibold text-rose-900">Delete Account</p>
                              <p className="text-[11px] text-rose-700">
                                Permanently removes this user and associated sessions.
                              </p>
                            </div>
                            {confirmDelete ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => void handleDelete()}
                                  className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete(false)}
                                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(true)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3 w-3" /> Delete User
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: ACTIVITY & REQUESTS */}
              {drawerTab === 'requests' && (
                <div className="space-y-3">
                  {org && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-900">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                      <span>
                        <strong>Zero-Access Privacy Active:</strong> This user belongs to <strong>{org.name}</strong>.
                        Verdicts, risk tiers, and timings are shown for support diagnostics, while raw organization prompts stay private to the Client Admin.
                      </span>
                    </div>
                  )}

                  <div className="rounded-2xl border border-stone-200 bg-white p-3.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={reqSearch}
                        onChange={(e) => setReqSearch(e.target.value)}
                        placeholder="Search verdicts, attack types, or reasons..."
                        className="w-full rounded-xl border border-stone-200 bg-[#fbfaf8] py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {(['ALL', 'BLOCK', 'REDACT', 'ALLOW'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setVerdictFilter(v)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                            verdictFilter === v
                              ? 'border-teal-700 bg-teal-700 text-white'
                              : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
                          }`}
                        >
                          {v === 'ALL' ? `All (${details.requests.length})` : v}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredRequests.length === 0 ? (
                    <div className="rounded-2xl border border-stone-200 bg-white px-4 py-10 text-center text-xs text-slate-500">
                      No matching requests recorded for this user.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredRequests.map((req) => {
                        const open = expandedReqId === req.id;
                        return (
                          <div
                            key={req.id}
                            className="rounded-2xl border border-stone-200 bg-white p-3.5 transition hover:border-stone-300"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${verdictPillClass(
                                    req.verdict
                                  )}`}
                                >
                                  {req.verdict}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${riskPillClass(
                                    req.risk_level
                                  )}`}
                                >
                                  {req.risk_level}
                                </span>
                              </div>
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <Clock className="h-3 w-3" /> {formatDate(req.created_at)}
                              </span>
                            </div>

                            <p
                              className={`mt-2 whitespace-pre-wrap break-words rounded-xl bg-[#fbfaf8] p-2.5 text-xs ${
                                req.is_masked ? 'italic text-slate-500' : 'text-slate-800'
                              }`}
                            >
                              {req.prompt}
                            </p>

                            <button
                              type="button"
                              onClick={() => setExpandedReqId(open ? null : req.id)}
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800"
                            >
                              {open ? (
                                <>
                                  Hide verdict details <ChevronUp className="h-3.5 w-3.5" />
                                </>
                              ) : (
                                <>
                                  Inspect verdict &amp; latency <ChevronDown className="h-3.5 w-3.5" />
                                </>
                              )}
                            </button>

                            {open && (
                              <div className="mt-2 space-y-1.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-xs text-slate-700">
                                <p>
                                  <strong className="text-slate-900">Reasoning:</strong> {req.reason}
                                </p>
                                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-500">
                                  {req.model_used && <span>Model: {req.model_used}</span>}
                                  {req.processing_time_ms != null && (
                                    <span>Latency: {req.processing_time_ms} ms</span>
                                  )}
                                  {req.confidence != null && (
                                    <span>Confidence: {Math.round(req.confidence * 100)}%</span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: VIOLATIONS & MODERATION HISTORY */}
              {drawerTab === 'history' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Security Violations ({details.violations.length})
                    </h3>
                    {details.violations.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">No security violations recorded.</p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {details.violations.map((v) => (
                          <div key={v.id} className="rounded-xl border border-rose-100 bg-rose-50/40 p-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                                  {v.verdict}
                                </span>
                                {v.warned && (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                    Warned
                                  </span>
                                )}
                                {v.banned && (
                                  <span className="rounded-full bg-rose-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                                    Auto-Suspended
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-400">{formatDate(v.created_at)}</span>
                            </div>
                            <p className={`mt-1.5 ${v.is_masked ? 'italic text-slate-500' : 'text-slate-800'}`}>
                              {v.prompt}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Moderation &amp; Governance History ({details.history.length})
                    </h3>
                    {details.history.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">No warnings, suspensions, or role updates yet.</p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {details.history.map((ev) => {
                          const style = historyEventStyle(ev);
                          return (
                            <div key={ev.id} className={`rounded-xl border p-3 text-xs ${style.cls}`}>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}>
                                  {style.label}
                                </span>
                                <span className="text-[11px] opacity-75">{formatDate(ev.created_at)}</span>
                              </div>
                              {ev.reason && <p className="mt-1.5">{ev.reason}</p>}
                              {ev.issued_by && (
                                <p className="mt-1 text-[11px] opacity-75">By: {ev.issued_by}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
