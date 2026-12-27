import { useEffect, useState, useCallback, useMemo, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Users,
  BarChart3,
  LifeBuoy,
  ArrowRight,
  MailPlus,
  ShieldCheck,
  Cpu,
  ScrollText,
  KeyRound,
  Copy,
  Check,
  UserCheck,
  XCircle,
  Search,
  Crown,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';
import MemberDetailDrawer from '@/components/company/MemberDetailDrawer';

type Member = {
  id: string;
  username: string;
  email: string;
  role: string;
  platform_role?: string;
  is_owner?: boolean;
  is_active?: boolean;
  is_suspended?: boolean;
  warnings_count?: number;
  total_violations?: number;
  requests_count?: number;
  last_login?: string | null;
  joined_at?: string;
  monthly_token_limit?: number | null;
  tokens_used?: number;
};
type Invite = { id: string; email: string; role: string; status: string; token?: string; created_at?: string };
type AuditEntry = {
  id: string;
  user_email: string;
  username?: string;
  event_type: string;
  risk_level?: string | null;
  detail?: string | null;
  created_at?: string;
};
type WorkspaceData = {
  workspace: {
    id: string;
    name: string;
    domain?: string;
    plan: string;
    seat_limit: number;
    monthly_quota: number;
    allowed_models?: string[] | null;
    default_token_limit?: number;
    approval_status?: string;
    support_access_expires_at?: string | null;
  } | null;
  members: Member[];
  invites: Invite[];
  usage: {
    seats_used: number;
    seat_limit: number;
    requests_used: number;
    monthly_quota: number;
    token_pool_used?: number;
    token_pool_total?: number;
  } | null;
  discovered_workspace?: { id: string; name: string; domain?: string; request_status?: string | null } | null;
};

const AVAILABLE_MODELS = ['nova', 'groq', 'gemini', 'mistral', 'openai', 'anthropic'];

export default function CompanyWorkspace() {
  const { user, token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<WorkspaceData>({ workspace: null, members: [], invites: [], usage: null });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('Overview');
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [inviteRole, setInviteRole] = useState<'company_member' | 'company_admin'>('company_member');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [savingModels, setSavingModels] = useState(false);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [latestJoinLink, setLatestJoinLink] = useState<string>('');
  const [copiedLatestLink, setCopiedLatestLink] = useState<boolean>(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<'all' | 'admins' | 'members' | 'suspended'>('all');

  const loadWorkspace = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/company/workspace`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch {
      setError('Could not load company workspace.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const inviteToken = searchParams.get('invite');
    if (inviteToken && token) {
      fetch(`${API_BASE_URL}/company/invite/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ token: inviteToken }),
      })
        .then(async (r) => {
          const j = await r.json().catch(() => ({}));
          if (r.ok) {
            setNotice(j.message || 'Joined company workspace!');
            setSearchParams({});
            await loadWorkspace();
          } else {
            setError(j.detail || 'Could not accept invitation.');
          }
        })
        .catch(() => setError('Could not accept invitation.'));
    } else {
      void loadWorkspace();
    }
  }, [token, searchParams, setSearchParams, loadWorkspace]);

  const createWorkspace = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await fetch(`${API_BASE_URL}/company/workspace`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: name.trim(), domain: domain.trim() || undefined }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(j.detail || 'Failed to create workspace.');
      return;
    }
    setNotice('Company workspace created! You are now the Company Admin.');
    await loadWorkspace();
  };

  const createJoinLink = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await fetch(`${API_BASE_URL}/company/join-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ role: inviteRole }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(j.detail || 'Failed to create join link.');
      return;
    }
    const joinLink =
      j.join_link || (j.token ? `${window.location.origin}/company-workspace?invite=${j.token}` : '');
    setLatestJoinLink(joinLink);
    setCopiedLatestLink(false);
    setNotice('Join link created! Share it with your team.');
    await loadWorkspace();
  };

  const copyInviteLink = async (inv: Invite) => {
    if (!inv.token) return;
    const url = `${window.location.origin}/company-workspace?invite=${inv.token}`;
    await navigator.clipboard.writeText(url);
    setCopiedInviteId(inv.id);
    setTimeout(() => setCopiedInviteId((prev) => (prev === inv.id ? null : prev)), 2500);
  };

  const requestJoinWorkspace = async (workspaceId: string) => {
    setError('');
    setNotice('');
    const res = await fetch(`${API_BASE_URL}/company/workspace/request-join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ workspace_id: workspaceId }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(j.detail || 'Could not submit join request.');
      return;
    }
    setNotice(j.message || 'Join request submitted for Client Admin approval.');
    await loadWorkspace();
  };

  const handleInviteDecision = async (inviteId: string, action: 'approve' | 'reject') => {
    setError('');
    setNotice('');
    const res = await fetch(`${API_BASE_URL}/company/invites/${inviteId}/${action}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(j.detail || `Failed to ${action} request.`);
      return;
    }
    setNotice(j.message || `Request ${action}d.`);
    await loadWorkspace();
  };

  const loadAuditLogs = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/company/audit`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setAuditLogs(json.logs || json.events || []);
      }
    } catch {
      // ignore if not admin
    }
  }, [token]);

  const toggleModel = async (modelName: string) => {
    if (!token || !data.workspace) return;
    const current = data.workspace.allowed_models ?? AVAILABLE_MODELS;
    const updated = current.includes(modelName)
      ? current.filter((m) => m !== modelName)
      : [...current, modelName];
    setSavingModels(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${API_BASE_URL}/company/models`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ allowed_models: updated }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(j.detail || 'Failed to update allowed models.');
      } else {
        setNotice('Allowed models updated for your organization.');
        await loadWorkspace();
      }
    } finally {
      setSavingModels(false);
    }
  };

  const toggleSupportAccess = async (enabled: boolean) => {
    if (!token) return;
    setError('');
    setNotice('');
    const res = await fetch(`${API_BASE_URL}/company/support-access`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ enabled, minutes: 30 }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(j.detail || 'Failed to update support access.');
      return;
    }
    setNotice(
      j.message ||
        (enabled
          ? '30-minute consent-based Prohori Technical Support access enabled.'
          : 'Technical support access revoked.')
    );
    await loadWorkspace();
  };

  const topUpTokens = async () => {
    setError('');
    setNotice('');
    const res = await fetch(`${API_BASE_URL}/company/tokens/topup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ tokens: 500000 }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(j.detail || 'Could not top up organization tokens.');
      return;
    }
    setNotice(j.message || 'Added 500,000 tokens to your shared organization pool.');
    await loadWorkspace();
  };

  const isCompanyAdmin = user?.role === 'client_admin' || user?.role === 'super_admin' || data.members.some((m) => m.email === user?.email && m.role === 'company_admin');
  const tabs = isCompanyAdmin ? ['Overview', 'Team', 'Models', 'Usage', 'Audit', 'Support'] : ['Overview', 'Team', 'Usage', 'Support'];
  const input = 'mt-2 w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-slate-900';
  const button = 'rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800';

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return data.members.filter((m) => {
      if (memberFilter === 'admins' && m.role !== 'company_admin') return false;
      if (memberFilter === 'members' && m.role !== 'company_member') return false;
      if (memberFilter === 'suspended' && !m.is_suspended) return false;
      if (!q) return true;
      return (
        m.username.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
      );
    });
  }, [data.members, memberSearch, memberFilter]);

  if (loading) {
    return (
      <main className="min-h-full bg-[#fbfaf8] px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-5xl text-sm text-slate-600">Loading company workspace...</div>
      </main>
    );
  }

  return (
    <main className="min-h-full bg-[#fbfaf8] px-4 py-8 text-slate-900 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-teal-200 bg-teal-700 text-lg font-bold text-white shadow-xs">
              {data.workspace?.name ? data.workspace.name.slice(0, 2).toUpperCase() : <Building2 size={22} />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {data.workspace
                    ? data.workspace.name
                    : user?.role === 'user'
                    ? 'Organization Workspace'
                    : 'Create your Organization Workspace'}
                </h1>
                {data.workspace?.domain && (
                  <span className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {data.workspace.domain}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-slate-600">
                {isCompanyAdmin ? 'Organization Admin Console' : 'Protected Organization Member'} ·{' '}
                <span className="font-semibold capitalize text-teal-800">
                  {(user?.role || 'user').replace('_', ' ')}
                </span>
              </p>
            </div>
          </div>

          {data.workspace && data.usage && (
            <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-2.5 shadow-2xs">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Shared Token Pool
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {(data.usage.token_pool_used ?? 0).toLocaleString()} /{' '}
                  {(data.usage.token_pool_total ?? 1000000).toLocaleString()}
                </p>
              </div>
              {isCompanyAdmin && (
                <button
                  type="button"
                  onClick={() => void topUpTokens()}
                  className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  +500K Tokens
                </button>
              )}
            </div>
          )}
        </div>

        {notice && <p role="status" className="mt-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

        {!data.workspace ? (
          <div className="mt-6 space-y-6">
            {data.discovered_workspace && (
              <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                      <Building2 size={13} /> Domain Match: @{data.discovered_workspace.domain}
                    </span>
                    <h2 className="mt-2 text-lg font-semibold text-slate-900">
                      Join {data.discovered_workspace.name}
                    </h2>
                    <p className="text-sm text-slate-600">
                      Your email domain matches this organization. Request access and wait for Client Admin approval.
                    </p>
                  </div>
                  {data.discovered_workspace.request_status === 'pending_approval' ? (
                    <span className="rounded-xl bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800">
                      Pending Admin Approval
                    </span>
                  ) : data.discovered_workspace.request_status === 'rejected' ? (
                    <span className="rounded-xl bg-rose-100 px-4 py-2 text-sm font-semibold text-rose-800">
                      Request Declined
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void requestJoinWorkspace(data.discovered_workspace!.id)}
                      className={button}
                    >
                      Request to Join
                    </button>
                  )}
                </div>
              </div>
            )}

            {user?.role !== 'user' ? (
              <form onSubmit={createWorkspace} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
                <h2 className="text-xl font-semibold">Set up your organization</h2>
                <p className="text-sm text-slate-600">Create a shared workspace for your team, invite members via link, and track company-wide AI security usage.</p>
                <label className="block text-sm font-medium">
                  Company Name
                  <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Acme FinTech Ltd." className={input} />
                </label>
                <label className="block text-sm font-medium">
                  Company Domain (optional)
                  <input maxLength={120} value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="e.g. acme.com" className={input} />
                </label>
                <button className={button}>Create Company Workspace</button>
              </form>
            ) : !data.discovered_workspace ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold text-slate-900">No Organization Workspace Linked</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Ask your Company Admin for a shareable workspace join link, or wait until your organization registers your email domain.
                </p>
              </div>
            ) : null}
            {latestJoinLink && (
              <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                <p className="text-xs font-semibold text-teal-900">
                  Shareable Join Link (WhatsApp / Email):
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    readOnly
                    value={latestJoinLink}
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                    className="flex-1 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(latestJoinLink);
                      setCopiedLatestLink(true);
                      setTimeout(() => setCopiedLatestLink(false), 2000);
                    }}
                    className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    {copiedLatestLink ? 'Copied!' : 'Copy Link'}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <nav aria-label="Workspace sections" className="my-6 flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => {
                    setTab(t);
                    if (t === 'Audit') void loadAuditLogs();
                  }}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${
                    tab === t ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-200 bg-white text-slate-700'
                  }`}
                >
                  {t}
                </button>
              ))}
            </nav>

            {tab === 'Overview' && (
              <section className="grid gap-4 sm:grid-cols-2">
                <button onClick={() => setTab('Team')} className="flex items-center gap-4 rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700"><Users size={22} /></span>
                  <span className="flex-1">
                    <strong className="block">{isCompanyAdmin ? 'Team & Invitations' : 'Team Members'}</strong>
                    <span className="text-sm text-slate-600">
                      {data.members.length} active members
                      {isCompanyAdmin ? ` · ${data.invites.filter((i) => i.status === 'pending').length} pending` : ''}
                    </span>
                  </span>
                  <ArrowRight size={17} className="text-teal-700" />
                </button>
                <button onClick={() => setTab('Usage')} className="flex items-center gap-4 rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700"><BarChart3 size={22} /></span>
                  <span className="flex-1">
                    <strong className="block">Company-Wide Usage</strong>
                    <span className="text-sm text-slate-600">{data.usage?.requests_used ?? 0} / {data.usage?.monthly_quota ?? 50000} requests</span>
                  </span>
                  <ArrowRight size={17} className="text-teal-700" />
                </button>
              </section>
            )}

            {tab === 'Team' && (
              <section className="space-y-6 rounded-2xl border border-stone-200 bg-white p-6">
                {isCompanyAdmin && (
                  <>
                    <div>
                      <h2 className="flex items-center gap-2 text-xl font-semibold"><MailPlus size={20} className="text-teal-700" /> Create Join Link</h2>
                      <p className="text-sm text-slate-600">Generate a shareable workspace join link (WhatsApp / Slack / Teams). Users with matching domain can join in real time.</p>
                    </div>
                    <form onSubmit={createJoinLink} className="grid gap-3 sm:grid-cols-2">
                      <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as 'company_member' | 'company_admin')} className="rounded-xl border border-stone-300 bg-white p-3 text-sm">
                        <option value="company_member">Company Member</option>
                        <option value="company_admin">Company Admin</option>
                      </select>
                      <button className={button}>Create Join Link</button>
                    </form>
                    {latestJoinLink && (
                      <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                        <p className="text-xs font-semibold text-teal-900">
                          Shareable Join Link (WhatsApp / Email):
                        </p>
                        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                          <input
                            type="text"
                            readOnly
                            value={latestJoinLink}
                            onClick={(e) => (e.target as HTMLInputElement).select()}
                            className="flex-1 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs text-slate-700"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(latestJoinLink);
                              setCopiedLatestLink(true);
                              setTimeout(() => setCopiedLatestLink(false), 2000);
                            }}
                            className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                          >
                            {copiedLatestLink ? 'Copied!' : 'Copy Link'}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800">
                        Organization Members ({filteredMembers.length} of {data.members.length})
                      </h3>
                      {isCompanyAdmin && (
                        <p className="text-xs text-slate-500">
                          Hover over any member&apos;s name for a quick summary, or click a member to inspect chats, token limits, and manage roles.
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search
                          size={14}
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          type="text"
                          value={memberSearch}
                          onChange={(e) => setMemberSearch(e.target.value)}
                          placeholder="Search member..."
                          className="w-44 rounded-xl border border-stone-200 bg-[#fbfaf8] py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none sm:w-52"
                        />
                      </div>
                      <div className="flex rounded-xl border border-stone-200 bg-[#fbfaf8] p-0.5 text-xs">
                        {(
                          [
                            ['all', 'All'],
                            ['admins', 'Admins'],
                            ['members', 'Members'],
                            ['suspended', 'Suspended'],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setMemberFilter(key)}
                            className={`rounded-lg px-2.5 py-1 font-medium transition ${
                              memberFilter === key
                                ? 'bg-white text-teal-800 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {filteredMembers.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-stone-200 bg-[#fbfaf8] p-6 text-center text-xs text-slate-500">
                      No members match your filter.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredMembers.map((m) => {
                        const limit = m.monthly_token_limit ?? data.workspace?.default_token_limit ?? 100000;
                        const used = m.tokens_used ?? 0;
                        const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
                        const roleLabel = m.role === 'company_admin' ? 'Company Admin' : 'Org Member';

                        return (
                          <div
                            key={m.id}
                            onClick={() => {
                              if (isCompanyAdmin) setSelectedMemberId(m.id);
                            }}
                            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                              isCompanyAdmin
                                ? 'cursor-pointer border-stone-200 bg-[#fbfaf8]/70 hover:border-teal-300 hover:bg-white hover:shadow-2xs'
                                : 'border-stone-200 bg-stone-50'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700/10 text-xs font-bold text-teal-800">
                                {m.username.slice(0, 2).toUpperCase()}
                              </div>

                              <div className="min-w-0">
                                {/* Member Name with Sleek Hover Popover */}
                                <div className="group relative inline-flex items-center gap-1.5">
                                  <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-teal-800">
                                    {m.username}
                                  </span>
                                  {m.is_owner && (
                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                      <Crown size={10} /> Owner
                                    </span>
                                  )}
                                  {m.is_suspended && (
                                    <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                      Suspended
                                    </span>
                                  )}
                                  {(m.warnings_count ?? 0) > 0 && !m.is_suspended && (
                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                      <AlertTriangle size={10} /> {m.warnings_count}/3
                                    </span>
                                  )}

                                  {/* Floating Hover Popover Card */}
                                  <div className="pointer-events-none invisible absolute bottom-full left-0 z-30 mb-2 w-64 rounded-xl border border-stone-200 bg-white p-3 opacity-0 shadow-lg transition-all duration-150 group-hover:visible group-hover:opacity-100">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="truncate text-xs font-bold text-slate-900">{m.username}</p>
                                      <span
                                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                          m.role === 'company_admin'
                                            ? 'bg-teal-50 text-teal-800'
                                            : 'bg-stone-100 text-slate-700'
                                        }`}
                                      >
                                        {roleLabel}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 truncate text-[11px] text-slate-500">{m.email}</p>
                                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-600">
                                      <span>
                                        Status:{' '}
                                        <strong className={m.is_suspended ? 'text-rose-600' : 'text-emerald-700'}>
                                          {m.is_suspended ? 'Suspended' : 'Active'}
                                        </strong>
                                      </span>
                                      <span>{m.requests_count ?? 0} prompts</span>
                                    </div>
                                    <div className="mt-1.5">
                                      <div className="flex justify-between text-[10px] text-slate-500">
                                        <span>Tokens</span>
                                        <span>
                                          {used.toLocaleString()} / {limit.toLocaleString()}
                                        </span>
                                      </div>
                                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                                        <div
                                          className={`h-full rounded-full ${
                                            pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-teal-600'
                                          }`}
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>
                                    {isCompanyAdmin && (
                                      <p className="mt-2 border-t border-stone-100 pt-1.5 text-[10px] font-semibold text-teal-700">
                                        Click to view chats, tokens & manage user →
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <p className="truncate text-xs text-slate-500">
                                  {m.email}
                                  {typeof m.requests_count === 'number' && ` · ${m.requests_count} prompts`}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                              {/* Token usage mini progress */}
                              <div className="w-36 sm:w-44">
                                <div className="flex items-center justify-between text-[11px] text-slate-600">
                                  <span className="font-semibold text-slate-800">{used.toLocaleString()}</span>
                                  <span className="text-slate-400">/ {limit.toLocaleString()} tok</span>
                                </div>
                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80">
                                  <div
                                    className={`h-full rounded-full ${
                                      pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-teal-600'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  m.role === 'company_admin'
                                    ? 'bg-teal-50 text-teal-800'
                                    : 'bg-stone-100 text-slate-700'
                                }`}
                              >
                                <ShieldCheck size={12} /> {roleLabel}
                              </span>

                              {isCompanyAdmin && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMemberId(m.id);
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-600 hover:text-teal-800"
                                >
                                  <SlidersHorizontal size={12} /> Manage
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {isCompanyAdmin && data.invites.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-slate-700">Invitations & Join Requests</h3>
                    {data.invites.map((inv) => {
                      const isJoinLinkEntry = inv.email.startsWith('join-link-');
                      const isUnclaimedJoinLink = isJoinLinkEntry && inv.status === 'pending';
                      return (
                      <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 p-3 text-sm">
                        <div>
                          <span className="font-medium text-slate-800">
                            {isJoinLinkEntry ? 'Shareable Join Link' : inv.email}
                          </span>
                          <span className="ml-2 text-xs text-slate-500">({inv.role})</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {inv.status === 'pending' && inv.token && (
                            <button
                              type="button"
                              onClick={() => void copyInviteLink(inv)}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-stone-50"
                            >
                              {copiedInviteId === inv.id ? <Check size={13} className="text-teal-700" /> : <Copy size={13} />}
                              {copiedInviteId === inv.id ? 'Copied!' : 'Copy Join Link'}
                            </button>
                          )}
                          {isCompanyAdmin && isUnclaimedJoinLink && (
                            <button
                              type="button"
                              onClick={() => void handleInviteDecision(inv.id, 'reject')}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                            >
                              <XCircle size={13} /> Revoke
                            </button>
                          )}
                          {isCompanyAdmin && !isUnclaimedJoinLink && (inv.status === 'pending_approval' || inv.status === 'pending') && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleInviteDecision(inv.id, 'approve')}
                                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800"
                              >
                                <UserCheck size={13} /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleInviteDecision(inv.id, 'reject')}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                              >
                                <XCircle size={13} /> Reject
                              </button>
                            </>
                          )}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                              inv.status === 'pending_approval'
                                ? 'bg-amber-100 text-amber-800'
                                : inv.status === 'accepted'
                                ? 'bg-teal-100 text-teal-800'
                                : inv.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-stone-100 text-slate-700'
                            }`}
                          >
                            {inv.status.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {tab === 'Usage' && (
              <section className="space-y-6 rounded-2xl border border-stone-200 bg-white p-6">
                <div>
                  <h2 className="text-xl font-semibold">Company-Wide Usage & Token Pool</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Real-time seats, screened prompts, and per-member token allocation across your workspace.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-4">
                    <p className="text-xs font-semibold uppercase text-teal-800">Active Seats</p>
                    <p className="mt-1 text-2xl font-bold text-teal-950">
                      {data.usage?.seats_used ?? 0} / {data.usage?.seat_limit ?? 25}
                    </p>
                  </div>
                  <div className="rounded-xl border border-stone-200 bg-[#fbfaf8] p-4">
                    <p className="text-xs font-semibold uppercase text-slate-600">Screened Prompts</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">
                      {(data.usage?.requests_used ?? 0).toLocaleString()} /{' '}
                      {(data.usage?.monthly_quota ?? 50000).toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-4">
                    <p className="text-xs font-semibold uppercase text-teal-800">Shared Token Pool</p>
                    <p className="mt-1 text-2xl font-bold text-teal-950">
                      {(data.usage?.token_pool_used ?? 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-teal-800">
                      of {(data.usage?.token_pool_total ?? 1000000).toLocaleString()} tokens
                    </p>
                  </div>
                </div>

                {data.members.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-slate-800">Per-Member Token Usage</h3>
                    {data.members.map((m) => {
                      const limit = m.monthly_token_limit ?? data.workspace?.default_token_limit ?? 100000;
                      const used = m.tokens_used ?? 0;
                      const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
                      return (
                        <div
                          key={m.id}
                          onClick={() => {
                            if (isCompanyAdmin) setSelectedMemberId(m.id);
                          }}
                          className={`rounded-xl border border-stone-200 bg-[#fbfaf8] p-3.5 ${
                            isCompanyAdmin ? 'cursor-pointer transition hover:border-teal-300 hover:bg-white' : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-semibold text-slate-900">{m.username}</span>
                              <span className="ml-2 text-slate-500">{m.email}</span>
                            </div>
                            <span className="font-semibold text-slate-800">
                              {used.toLocaleString()} / {limit.toLocaleString()} tokens ({pct}%)
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200">
                            <div
                              className={`h-full rounded-full ${
                                pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-teal-600'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <Link to="/billing" className={`${button} inline-flex items-center gap-2`}>
                    Manage Plan & Demo Billing <ArrowRight size={16} />
                  </Link>
                  {isCompanyAdmin && (
                    <button
                      type="button"
                      onClick={() => void topUpTokens()}
                      className="rounded-xl border border-teal-700 bg-white px-4 py-3 text-sm font-semibold text-teal-800 hover:bg-teal-50"
                    >
                      + Top Up 500,000 Shared Tokens
                    </button>
                  )}
                </div>
              </section>
            )}

            {tab === 'Models' && isCompanyAdmin && (
              <section className="rounded-2xl border border-stone-200 bg-white p-6">
                <h2 className="flex items-center gap-2 text-xl font-semibold"><Cpu size={20} className="text-teal-700" /> Allowed AI Models & Guardrails</h2>
                <p className="mt-1 text-sm text-slate-600">Control which LLM providers your organization members can use.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {AVAILABLE_MODELS.map((modelName) => {
                    const enabled = (data.workspace?.allowed_models ?? AVAILABLE_MODELS).includes(modelName);
                    return (
                      <button
                        key={modelName}
                        type="button"
                        disabled={savingModels}
                        onClick={() => void toggleModel(modelName)}
                        className={`flex items-center justify-between rounded-xl border p-3.5 text-sm font-semibold transition ${
                          enabled ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-stone-200 bg-stone-50 text-slate-500'
                        }`}
                      >
                        <span className="uppercase">{modelName}</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs ${enabled ? 'bg-teal-700 text-white' : 'bg-stone-200 text-slate-600'}`}>
                          {enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {tab === 'Audit' && isCompanyAdmin && (
              <section className="rounded-2xl border border-stone-200 bg-white p-6">
                <h2 className="flex items-center gap-2 text-xl font-semibold"><ScrollText size={20} className="text-teal-700" /> Organization Audit Logs</h2>
                <p className="mt-1 text-sm text-slate-600">Only visible to your organization&apos;s Client Admin. Prohori AI cannot view your prompts.</p>
                <div className="mt-4 space-y-2">
                  {auditLogs.length === 0 ? (
                    <p className="text-sm text-slate-500">No audit events recorded yet.</p>
                  ) : (
                    auditLogs.map((log) => (
                      <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 p-3 text-sm">
                        <div>
                          <span className="font-semibold text-slate-900">{log.event_type}</span>
                          <span className="ml-2 text-xs text-slate-500">by {log.user_email}</span>
                          {log.detail && <p className="text-xs text-slate-600">{log.detail}</p>}
                        </div>
                        <span className="text-xs text-slate-400">{log.created_at ? new Date(log.created_at).toLocaleString() : ''}</span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            )}

            {tab === 'Support' && (
              <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-semibold"><LifeBuoy size={20} className="text-teal-700" /> Dedicated Support</h2>
                  <p className="mt-2 text-sm text-slate-600">Submit a ticket to your Prohori AI Account Manager or browse help articles.</p>
                </div>
                {isCompanyAdmin && (
                  <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-teal-950">
                            <KeyRound size={15} /> Consent-Based Technical Support Access
                          </h3>
                          {data?.workspace?.support_access_expires_at && new Date(data.workspace.support_access_expires_at) > new Date() ? (
                            <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                              Active until {new Date(data.workspace.support_access_expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-stone-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                              Inactive
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-teal-800">
                          Grant Prohori AI Technical Support temporary 30-minute diagnostic access to troubleshoot workspace issues. All actions are audit-logged.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {data?.workspace?.support_access_expires_at && new Date(data.workspace.support_access_expires_at) > new Date() && (
                          <button
                            type="button"
                            onClick={() => void toggleSupportAccess(false)}
                            className="rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Revoke Access
                          </button>
                        )}
                        <button type="button" onClick={() => void toggleSupportAccess(true)} className={button}>
                          Grant 30-Min Support Access
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-3">
                  <Link to="/support" className={button}>Open Support Center</Link>
                  <Link to="/help" className="rounded-xl border border-stone-300 px-4 py-3 text-sm font-semibold">Browse Help</Link>
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {isCompanyAdmin && (
        <MemberDetailDrawer
          userId={selectedMemberId}
          currentUserId={user?.id}
          token={token}
          onClose={() => setSelectedMemberId(null)}
          onUpdated={loadWorkspace}
        />
      )}
    </main>
  );
}
