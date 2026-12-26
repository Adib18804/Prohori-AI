import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Gauge,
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
import { API_BASE_URL } from '@/config/api';

type MemberProfile = {
  id: string;
  username: string;
  email: string;
  org_role: string;
  platform_role: string;
  is_owner: boolean;
  is_active: boolean;
  is_suspended: boolean;
  banned_until?: string | null;
  ban_reason?: string | null;
  warnings_count: number;
  last_warning_at?: string | null;
  total_violations: number;
  tokens_used: number;
  monthly_token_limit?: number | null;
  effective_token_limit: number;
  token_percent: number;
  joined_at?: string | null;
  last_login?: string | null;
  created_at?: string | null;
};

type MemberStats = {
  total_requests: number;
  allowed_count: number;
  blocked_count: number;
  redacted_count: number;
  sessions_count: number;
  violations_count: number;
  tokens_used: number;
  token_limit: number;
  token_percent: number;
};

type MemberSession = {
  id: string;
  name: string;
  message_count: number;
  created_at?: string | null;
  updated_at?: string | null;
};

type MemberChat = {
  id: string;
  session_id?: string | null;
  session_name: string;
  prompt: string;
  verdict: string;
  risk_level: string;
  risk_score?: number | null;
  confidence?: number | null;
  attack_types: string[];
  reason: string;
  model_used?: string | null;
  processing_time_ms?: number | null;
  redacted_prompt?: string | null;
  created_at?: string | null;
};

type MemberViolation = {
  id: string;
  prompt: string;
  verdict: string;
  risk_level?: string | null;
  attack_types: string[];
  warned: boolean;
  banned: boolean;
  created_at?: string | null;
};

type MemberAuditEvent = {
  id: string;
  event_type: string;
  risk_level?: string | null;
  success: boolean;
  detail?: string | null;
  created_at?: string | null;
};

type MemberDetailsResponse = {
  member: MemberProfile;
  stats: MemberStats;
  sessions: MemberSession[];
  chats: MemberChat[];
  violations: MemberViolation[];
  audit_events: MemberAuditEvent[];
};

interface MemberDetailDrawerProps {
  userId: string | null;
  currentUserId?: string;
  token: string | null;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

const TOKEN_PRESETS = [
  { label: '50K', value: 50000 },
  { label: '100K', value: 100000 },
  { label: '250K', value: 250000 },
  { label: '500K', value: 500000 },
  { label: '1M', value: 1000000 },
];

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

export default function MemberDetailDrawer({
  userId,
  currentUserId,
  token,
  onClose,
  onUpdated,
}: MemberDetailDrawerProps) {
  const [details, setDetails] = useState<MemberDetailsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'overview' | 'chats' | 'activity'>('overview');
  const [actionBusy, setActionBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Form states
  const [selectedRole, setSelectedRole] = useState<'company_member' | 'company_admin'>('company_member');
  const [tokenLimitInput, setTokenLimitInput] = useState('');
  const [warnReason, setWarnReason] = useState('');
  const [suspendDuration, setSuspendDuration] = useState<'24' | '168' | '720' | 'permanent'>('24');
  const [suspendReason, setSuspendReason] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Chat audit filters
  const [chatSearch, setChatSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'ALL' | 'ALLOW' | 'BLOCK' | 'REDACT'>('ALL');
  const [sessionFilter, setSessionFilter] = useState<string>('ALL');
  const [expandedChatId, setExpandedChatId] = useState<string | null>(null);

  const fetchDetails = useCallback(async () => {
    if (!userId || !token) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_BASE_URL}/company/members/${userId}/details`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.detail || 'Could not load member details.');
        return;
      }
      setDetails(json);
      setSelectedRole(json.member.org_role === 'company_admin' ? 'company_admin' : 'company_member');
      setTokenLimitInput(String(json.member.effective_token_limit ?? 100000));
    } catch {
      setErrorMsg('Network error loading member details.');
    } finally {
      setLoading(false);
    }
  }, [userId, token]);

  useEffect(() => {
    if (userId) {
      setDrawerTab('overview');
      setStatusMsg('');
      setErrorMsg('');
      setConfirmRemove(false);
      setChatSearch('');
      setVerdictFilter('ALL');
      setSessionFilter('ALL');
      setExpandedChatId(null);
      void fetchDetails();
    } else {
      setDetails(null);
    }
  }, [userId, fetchDetails]);

  useEffect(() => {
    if (!userId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [userId, onClose]);

  const filteredChats = useMemo(() => {
    if (!details) return [];
    const q = chatSearch.trim().toLowerCase();
    return details.chats.filter((c) => {
      if (verdictFilter !== 'ALL' && c.verdict !== verdictFilter) return false;
      if (sessionFilter !== 'ALL' && c.session_id !== sessionFilter) return false;
      if (!q) return true;
      return (
        c.prompt.toLowerCase().includes(q) ||
        (c.reason || '').toLowerCase().includes(q) ||
        (c.session_name || '').toLowerCase().includes(q) ||
        c.attack_types.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [details, chatSearch, verdictFilter, sessionFilter]);

  if (!userId) return null;

  const member = details?.member;
  const stats = details?.stats;
  const isSelf = Boolean(currentUserId && member && currentUserId === member.id);
  const canModerate = Boolean(member && !member.is_owner && !isSelf);

  const runAction = async (
    endpoint: string,
    method: 'PATCH' | 'PUT' | 'POST' | 'DELETE',
    body?: Record<string, unknown>,
    closeAfter = false
  ) => {
    if (!token || !userId) return;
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
        setErrorMsg(json.detail || 'Action failed.');
        return;
      }
      setStatusMsg(json.message || 'Updated successfully.');
      await onUpdated();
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
    runAction(`/company/members/${userId}/role`, 'PATCH', { role: selectedRole });

  const handleSaveLimit = () => {
    const parsed = parseInt(tokenLimitInput, 10);
    if (Number.isNaN(parsed) || parsed < 0) {
      setErrorMsg('Enter a valid non-negative token limit.');
      return;
    }
    void runAction(`/company/members/${userId}/limit`, 'PUT', { monthly_token_limit: parsed });
  };

  const handleWarn = () => {
    void runAction(`/company/members/${userId}/warn`, 'POST', {
      reason: warnReason.trim() || 'Organization AI security policy warning issued by Client Admin.',
    });
    setWarnReason('');
  };

  const handleResetWarnings = () =>
    runAction(`/company/members/${userId}/reset-warnings`, 'POST');

  const handleSuspend = () => {
    const isPermanent = suspendDuration === 'permanent';
    void runAction(`/company/members/${userId}/suspend`, 'POST', {
      permanent: isPermanent,
      duration_hours: isPermanent ? null : parseInt(suspendDuration, 10),
      reason: suspendReason.trim() || 'Suspended by Organization Client Admin.',
    });
    setSuspendReason('');
  };

  const handleUnsuspend = () =>
    runAction(`/company/members/${userId}/unsuspend`, 'POST', {
      reason: 'Account restored by Organization Client Admin.',
    });

  const handleRemove = () =>
    runAction(`/company/members/${userId}`, 'DELETE', undefined, true);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Member details and governance"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-2xl flex-col border-l border-stone-200 bg-[#fbfaf8] shadow-2xl">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 bg-white px-5 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white shadow-2xs">
              {(member?.username || '?').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-bold text-slate-900">
                  {member?.username || 'Loading member...'}
                </h2>
                {member?.is_owner && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    <Crown size={11} /> Owner
                  </span>
                )}
                {member && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      member.org_role === 'company_admin'
                        ? 'bg-teal-50 text-teal-800'
                        : 'bg-stone-100 text-slate-700'
                    }`}
                  >
                    <ShieldCheck size={11} />
                    {member.org_role === 'company_admin' ? 'Company Admin' : 'Org Member'}
                  </span>
                )}
                {member && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      member.is_suspended
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {member.is_suspended ? 'Suspended' : 'Active'}
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-500">{member?.email || ''}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void fetchDetails()}
              disabled={loading}
              title="Refresh member data"
              className="rounded-lg border border-stone-200 bg-white p-2 text-slate-600 transition hover:bg-stone-50 hover:text-slate-900"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close panel"
              className="rounded-lg border border-stone-200 bg-white p-2 text-slate-600 transition hover:bg-stone-50 hover:text-slate-900"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Sub-nav Tabs */}
        <div className="flex items-center gap-1 border-b border-stone-200 bg-white px-5 pt-2">
          {[
            { id: 'overview', label: 'Overview & Controls', icon: UserCog },
            {
              id: 'chats',
              label: `Chats & Prompts (${stats?.total_requests ?? 0})`,
              icon: MessageSquare,
            },
            {
              id: 'activity',
              label: `Violations & Log (${stats?.violations_count ?? 0})`,
              icon: ShieldAlert,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = drawerTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setDrawerTab(item.id as 'overview' | 'chats' | 'activity')}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-teal-700 text-teal-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon size={14} />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {statusMsg && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-teal-900">
              <CheckCircle2 size={14} className="shrink-0 text-teal-700" />
              <span>{statusMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertTriangle size={14} className="shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading && !details ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Loading organization member profile & audit data...
            </div>
          ) : !member || !stats ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Member information unavailable.
            </div>
          ) : (
            <>
              {/* Quick KPI Strip */}
              <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-stone-200 bg-white p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Token Usage
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-900">
                    {stats.tokens_used.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    of {stats.token_limit.toLocaleString()} ({stats.token_percent}%)
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 bg-white p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Prompts Screened
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-900">{stats.total_requests}</p>
                  <p className="text-[11px] text-slate-500">
                    <span className="text-teal-700">{stats.allowed_count} ok</span> ·{' '}
                    <span className="text-rose-600">{stats.blocked_count} blk</span>
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 bg-white p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Trust Warnings
                  </p>
                  <p
                    className={`mt-1 text-base font-bold ${
                      member.warnings_count >= 2
                        ? 'text-rose-600'
                        : member.warnings_count === 1
                        ? 'text-amber-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {member.warnings_count} / 3
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {member.total_violations} total flags
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 bg-white p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Chat Sessions
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-900">{stats.sessions_count}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    Joined {member.joined_at ? new Date(member.joined_at).toLocaleDateString() : '—'}
                  </p>
                </div>
              </div>

              {/* TAB 1: OVERVIEW & GOVERNANCE */}
              {drawerTab === 'overview' && (
                <div className="space-y-4">
                  {/* Profile Metadata */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Member Identity & Metadata
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                        <Shield size={10} /> Data Plane · Password Protected
                      </span>
                    </div>
                    <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2.5 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-slate-500">Username</dt>
                        <dd className="font-semibold text-slate-900">{member.username}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Work Email</dt>
                        <dd className="font-semibold text-slate-900">{member.email}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Joined Workspace</dt>
                        <dd className="font-medium text-slate-800">{formatDate(member.joined_at)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Last Login</dt>
                        <dd className="font-medium text-slate-800">{formatDate(member.last_login)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Account Created</dt>
                        <dd className="font-medium text-slate-800">{formatDate(member.created_at)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Credentials</dt>
                        <dd className="font-mono text-[11px] text-slate-500">
                          Hidden (SHA/bcrypt protected)
                        </dd>
                      </div>
                    </dl>
                    {member.is_suspended && (
                      <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                        <p className="font-semibold">Account Currently Suspended</p>
                        <p className="mt-0.5 text-rose-800">
                          Reason: {member.ban_reason || 'Suspended by administrator'}
                        </p>
                        {member.banned_until && (
                          <p className="mt-0.5 text-[11px] text-rose-700">
                            Until:{' '}
                            {member.banned_until.startsWith('9999')
                              ? 'Permanent'
                              : formatDate(member.banned_until)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Token Allocation Control */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                        <Gauge size={14} className="text-teal-700" /> Monthly Token Limit & Consumption
                      </h3>
                      <span className="text-xs font-bold text-slate-800">
                        {stats.tokens_used.toLocaleString()} / {stats.token_limit.toLocaleString()}
                      </span>
                    </div>

                    <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          stats.token_percent >= 90
                            ? 'bg-rose-500'
                            : stats.token_percent >= 70
                            ? 'bg-amber-500'
                            : 'bg-teal-600'
                        }`}
                        style={{ width: `${Math.min(100, stats.token_percent)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Remaining allocation:{' '}
                      <strong className="text-slate-800">
                        {Math.max(0, stats.token_limit - stats.tokens_used).toLocaleString()} tokens
                      </strong>{' '}
                      (drawn from shared organization pool).
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {TOKEN_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setTokenLimitInput(String(p.value))}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            tokenLimitInput === String(p.value)
                              ? 'border-teal-700 bg-teal-50 text-teal-800'
                              : 'border-stone-200 bg-stone-50 text-slate-600 hover:bg-stone-100'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={tokenLimitInput}
                        onChange={(e) => setTokenLimitInput(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
                        placeholder="Monthly token cap"
                      />
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleSaveLimit}
                        className="shrink-0 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
                      >
                        Update Limit
                      </button>
                    </div>
                  </div>

                  {/* Role Management */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <UserCog size={14} className="text-teal-700" /> Organization Role & Privileges
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Assign whether this user is a standard protected chat member or an organization admin.
                    </p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <select
                        value={selectedRole}
                        disabled={member.is_owner || actionBusy}
                        onChange={(e) =>
                          setSelectedRole(e.target.value as 'company_member' | 'company_admin')
                        }
                        className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 disabled:bg-stone-100 disabled:text-slate-500"
                      >
                        <option value="company_member">Company Member (Protected Chat Access)</option>
                        <option value="company_admin">Company Admin (Full Org Governance & Audit)</option>
                      </select>
                      <button
                        type="button"
                        disabled={member.is_owner || actionBusy || selectedRole === member.org_role}
                        onClick={() => void handleSaveRole()}
                        className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40"
                      >
                        Save Role
                      </button>
                    </div>
                    {member.is_owner && (
                      <p className="mt-2 text-[11px] text-amber-700">
                        Workspace owner always retains Company Admin privileges.
                      </p>
                    )}
                  </div>

                  {/* Moderation & Lifecycle Controls */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <ShieldAlert size={14} className="text-amber-600" /> Trust, Moderation & Access Control
                    </h3>

                    {!canModerate ? (
                      <p className="mt-2 text-xs text-slate-500">
                        {isSelf
                          ? 'Self-moderation actions are disabled on your own admin account.'
                          : 'Moderation actions are disabled on the organization owner.'}
                      </p>
                    ) : (
                      <div className="mt-3 space-y-4">
                        {/* Warn & Reset Warnings */}
                        <div className="rounded-xl border border-stone-200 bg-[#fbfaf8] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800">
                              Formal Warning ({member.warnings_count}/3 strikes)
                            </span>
                            {member.warnings_count > 0 && (
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => void handleResetWarnings()}
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-stone-50"
                              >
                                <RotateCcw size={11} /> Clear Warnings
                              </button>
                            )}
                          </div>
                          <div className="mt-2 flex gap-2">
                            <input
                              type="text"
                              value={warnReason}
                              onChange={(e) => setWarnReason(e.target.value)}
                              placeholder="Optional warning note (sent to user's notifications)"
                              className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                            />
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={handleWarn}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                            >
                              <AlertTriangle size={12} /> Warn
                            </button>
                          </div>
                        </div>

                        {/* Suspend / Unsuspend */}
                        <div className="rounded-xl border border-stone-200 bg-[#fbfaf8] p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-800">
                              {member.is_suspended ? 'Restore Suspended Account' : 'Suspend Member Access'}
                            </span>
                          </div>
                          {member.is_suspended ? (
                            <div className="mt-2 flex items-center justify-between gap-3">
                              <p className="text-xs text-slate-600">
                                Reactivate this member so they can access protected chat again.
                              </p>
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => void handleUnsuspend()}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                              >
                                <UserCheck size={13} /> Unsuspend Member
                              </button>
                            </div>
                          ) : (
                            <div className="mt-2 space-y-2">
                              <div className="flex flex-col gap-2 sm:flex-row">
                                <select
                                  value={suspendDuration}
                                  onChange={(e) =>
                                    setSuspendDuration(
                                      e.target.value as '24' | '168' | '720' | 'permanent'
                                    )
                                  }
                                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                                >
                                  <option value="24">24 Hours</option>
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
                                  <Ban size={12} /> Suspend
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Remove from Organization */}
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
                          <div>
                            <p className="text-xs font-semibold text-rose-900">
                              Remove from Organization
                            </p>
                            <p className="text-[11px] text-rose-700">
                              Revokes workspace membership and shared token pool access immediately.
                            </p>
                          </div>
                          {confirmRemove ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => void handleRemove()}
                                className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                              >
                                Confirm Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemove(false)}
                                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRemove(true)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 size={12} /> Remove Member
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: CHAT & PROMPT AUDIT */}
              {drawerTab === 'chats' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-stone-200 bg-white p-3.5">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <div className="relative flex-1">
                        <Search
                          size={14}
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          type="text"
                          value={chatSearch}
                          onChange={(e) => setChatSearch(e.target.value)}
                          placeholder="Search prompts, verdicts, attack types..."
                          className="w-full rounded-xl border border-stone-200 bg-[#fbfaf8] py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                        />
                      </div>
                      {details.sessions.length > 0 && (
                        <select
                          value={sessionFilter}
                          onChange={(e) => setSessionFilter(e.target.value)}
                          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-slate-700"
                        >
                          <option value="ALL">All Sessions ({details.sessions.length})</option>
                          {details.sessions.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.message_count})
                            </option>
                          ))}
                        </select>
                      )}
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
                          {v === 'ALL' ? `All (${details.chats.length})` : v}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredChats.length === 0 ? (
                    <div className="rounded-2xl border border-stone-200 bg-white px-4 py-10 text-center text-xs text-slate-500">
                      No matching prompts found for this member yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredChats.map((chat) => {
                        const isOpen = expandedChatId === chat.id;
                        return (
                          <div
                            key={chat.id}
                            className="rounded-2xl border border-stone-200 bg-white p-3.5 transition hover:border-stone-300"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${verdictPillClass(
                                    chat.verdict
                                  )}`}
                                >
                                  {chat.verdict}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${riskPillClass(
                                    chat.risk_level
                                  )}`}
                                >
                                  {chat.risk_level}
                                </span>
                                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                  {chat.session_name}
                                </span>
                              </div>
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <Clock size={11} />
                                {formatDate(chat.created_at)}
                              </span>
                            </div>

                            <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-[#fbfaf8] p-2.5 text-xs leading-relaxed text-slate-800">
                              {chat.prompt}
                            </p>

                            {chat.attack_types.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {chat.attack_types.map((atk) => (
                                  <span
                                    key={atk}
                                    className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700"
                                  >
                                    {atk}
                                  </span>
                                ))}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => setExpandedChatId(isOpen ? null : chat.id)}
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800"
                            >
                              {isOpen ? (
                                <>
                                  Hide verdict reasoning <ChevronUp size={13} />
                                </>
                              ) : (
                                <>
                                  Inspect verdict & metadata <ChevronDown size={13} />
                                </>
                              )}
                            </button>

                            {isOpen && (
                              <div className="mt-2 space-y-1.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-xs text-slate-700">
                                <p>
                                  <strong className="text-slate-900">Verdict Reason:</strong>{' '}
                                  {chat.reason}
                                </p>
                                {chat.redacted_prompt && (
                                  <p>
                                    <strong className="text-slate-900">Redacted Prompt:</strong>{' '}
                                    {chat.redacted_prompt}
                                  </p>
                                )}
                                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-500">
                                  {chat.model_used && <span>Model: {chat.model_used}</span>}
                                  {chat.processing_time_ms != null && (
                                    <span>Latency: {chat.processing_time_ms} ms</span>
                                  )}
                                  {chat.confidence != null && (
                                    <span>Confidence: {Math.round(chat.confidence * 100)}%</span>
                                  )}
                                  {chat.risk_score != null && (
                                    <span>Risk Score: {chat.risk_score.toFixed(2)}</span>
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

              {/* TAB 3: VIOLATIONS & ACTIVITY */}
              {drawerTab === 'activity' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Security Violations ({details.violations.length})
                    </h3>
                    {details.violations.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">
                        Clean record — no security violations recorded for this member.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {details.violations.map((v) => (
                          <div
                            key={v.id}
                            className="rounded-xl border border-rose-100 bg-rose-50/40 p-3 text-xs"
                          >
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
                              <span className="text-[11px] text-slate-400">
                                {formatDate(v.created_at)}
                              </span>
                            </div>
                            <p className="mt-1.5 text-slate-800">{v.prompt}</p>
                            {v.attack_types.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {v.attack_types.map((t) => (
                                  <span
                                    key={t}
                                    className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-rose-700"
                                  >
                                    {t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Recent Member Activity Log ({details.audit_events.length})
                    </h3>
                    {details.audit_events.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">No recent activity logged.</p>
                    ) : (
                      <div className="mt-3 divide-y divide-stone-100">
                        {details.audit_events.map((ev) => (
                          <div
                            key={ev.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-slate-900">{ev.event_type}</span>
                              {ev.detail && (
                                <p className="text-[11px] text-slate-600">{ev.detail}</p>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {formatDate(ev.created_at)}
                            </span>
                          </div>
                        ))}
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
