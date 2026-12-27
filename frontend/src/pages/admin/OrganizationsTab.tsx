import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Building2,
  CheckCircle2,
  KeyRound,
  LifeBuoy,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { API_BASE_URL } from '@/config/api';
import { useAuth } from '@/contexts/AuthContext';
import UserHoverCard from '@/components/ui/UserHoverCard';

interface ClientOrg {
  id: string;
  name: string;
  domain: string | null;
  plan: string;
  approval_status: string;
  seat_limit: number;
  monthly_quota: number;
  allowed_models: string[];
  account_manager_email: string | null;
  owner_email: string | null;
  owner_username: string | null;
  active_members: number;
  total_tokens_used: number;
  open_tickets: number;
  active_api_keys: number;
  total_api_keys: number;
  support_access_active: boolean;
  created_at: string | null;
}

interface OrgDiagnostics {
  organization: {
    id: string;
    name: string;
    domain: string | null;
    plan: string;
    account_manager_email: string | null;
    support_access_active: boolean;
  };
  telemetry: {
    active_members: number;
    seat_limit: number;
    total_tokens_used: number;
    monthly_quota: number;
    total_protected_requests: number;
    blocked_requests: number;
    total_gateway_requests: number;
  };
  gateway_tenants: Array<{
    tenant_id: string;
    name: string;
    is_active: boolean;
    monthly_request_limit: number;
    requests_used: number;
    active_keys: number;
    revoked_keys: number;
  }>;
  recent_tickets: Array<{
    id: string;
    subject: string;
    category: string;
    status: string;
    created_at: string | null;
  }>;
  privacy_notice: string;
}

export default function OrganizationsTab() {
  const { user, token, logout } = useAuth();
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<OrgDiagnostics | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState('');

  const authHeaders = () => {
    const activeToken = token || localStorage.getItem('token') || '';
    return {
      Authorization: `Bearer ${activeToken}`,
      'Content-Type': 'application/json',
    };
  };

  const loadOrganizations = async (query = search, silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      const res = await fetch(`${API_BASE_URL}/admin/organizations${qs}`, {
        headers: authHeaders(),
      });
      if (res.status === 401) {
        logout();
        setError('Session expired. Please sign in again.');
        return;
      }
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.detail || 'Could not load client organizations.');
      }
      const data = await res.json();
      setOrgs(data.organizations || []);
    } catch (err: any) {
      if (!silent) setError(err?.message || 'Could not load client organizations.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (!token && !localStorage.getItem('token')) return;
    loadOrganizations(search);
    const interval = setInterval(() => {
      loadOrganizations(search, true);
    }, 15000);
    return () => clearInterval(interval);
  }, [token]);

  const handleAssignToMe = async (org: ClientOrg) => {
    if (!user?.email) return;
    setAssigningId(org.id);
    setNotice('');
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/organizations/${org.id}/assign-manager`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ account_manager_email: user.email }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.detail || 'Failed to assign technical manager.');
      }
      setNotice(`Assigned ${user.email} as technical support manager for ${org.name}.`);
      await loadOrganizations();
    } catch (err: any) {
      setError(err?.message || 'Failed to assign technical manager.');
    } finally {
      setAssigningId(null);
    }
  };

  const openDiagnostics = async (orgId: string) => {
    setSelectedOrgId(orgId);
    setDiagLoading(true);
    setDiagError('');
    setDiagnostics(null);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/organizations/${orgId}/diagnostics`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.detail || `Could not load diagnostics (${res.status}).`);
      }
      const data = await res.json();
      setDiagnostics(data);
    } catch (err: any) {
      const msg = err?.message || 'Could not load diagnostics.';
      setDiagError(msg);
      setError(msg);
    } finally {
      setDiagLoading(false);
    }
  };

  const totalMembers = orgs.reduce((sum, o) => sum + (o.active_members || 0), 0);
  const totalOpenTickets = orgs.reduce((sum, o) => sum + (o.open_tickets || 0), 0);
  const totalActiveKeys = orgs.reduce((sum, o) => sum + (o.active_api_keys || 0), 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-700">
            Client Operations
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Client Organizations
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Monitor workspace health, assign support managers, and view privacy-safe API telemetry.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadOrganizations()}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition hover:bg-stone-50 sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Privacy Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/70 px-4 py-3 text-sm leading-relaxed text-teal-900">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
        <div>
          <span className="font-semibold">Zero-Access Privacy:</span> You can inspect API health, quotas, and support tickets. Private client chats and prompts stay strictly isolated inside each organization.
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Organizations</span>
            <Building2 className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{orgs.length}</div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Members</span>
            <Users className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totalMembers}</div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active API Keys</span>
            <KeyRound className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totalActiveKeys}</div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Open Tickets</span>
            <LifeBuoy className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totalOpenTickets}</div>
        </div>
      </div>

      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadOrganizations(search);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by organization name or domain (e.g. diu.edu.bd)..."
            className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          Search
        </button>
      </form>

      {/* Organizations Table / List */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading organizations...</div>
        ) : orgs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No client organizations found yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
              <thead className="bg-[#f7f6f2] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Admin</th>
                  <th className="px-4 py-3">Seats &amp; API Keys</th>
                  <th className="px-4 py-3">Support Manager</th>
                  <th className="px-4 py-3">Tickets</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {orgs.map((org) => (
                  <tr key={org.id} className="transition hover:bg-stone-50/70">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{org.name}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        <span>{org.domain || 'No domain'}</span>
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                          {org.plan}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {org.owner_username ? (
                        <UserHoverCard
                          username={org.owner_username}
                          email={org.owner_email}
                          role="client_admin"
                          isOwner
                          subtitle={org.name}
                          meta={[
                            { label: 'Org Seats', value: `${org.active_members} / ${org.seat_limit}` },
                            { label: 'API Keys', value: `${org.active_api_keys} active` },
                            { label: 'Tokens Used', value: (org.total_tokens_used || 0).toLocaleString() },
                            { label: 'Plan', value: org.plan.toUpperCase() },
                          ]}
                          hint="Click Diagnostics to inspect privacy-safe telemetry →"
                        >
                          <div className="group cursor-default">
                            <div className="font-semibold text-slate-900 transition-colors group-hover:text-teal-800">
                              {org.owner_username}
                            </div>
                            <div className="text-xs text-slate-500">{org.owner_email || '—'}</div>
                          </div>
                        </UserHoverCard>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      <div>
                        <span className="font-semibold text-slate-900">{org.active_members}</span> / {org.seat_limit} seats
                      </div>
                      <div className="mt-0.5">
                        <span className="font-semibold text-slate-900">{org.active_api_keys}</span> active keys
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {org.account_manager_email ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 font-medium text-teal-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {org.account_manager_email}
                        </span>
                      ) : (
                        <span className="text-slate-400">Not assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {org.open_tickets > 0 ? (
                        <Link
                          to="/admin/support"
                          className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
                        >
                          <LifeBuoy className="h-3.5 w-3.5" />
                          {org.open_tickets} open
                        </Link>
                      ) : (
                        <span className="text-slate-400">None</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {org.account_manager_email !== user?.email && (
                          <button
                            type="button"
                            disabled={assigningId === org.id}
                            onClick={() => handleAssignToMe(org)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-stone-50 disabled:opacity-50"
                          >
                            <UserCheck className="h-3.5 w-3.5 text-teal-700" />
                            {assigningId === org.id ? 'Assigning...' : 'Assign to me'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openDiagnostics(org.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                        >
                          <Activity className="h-3.5 w-3.5" />
                          Diagnostics
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Diagnostics Modal / Drawer */}
      {selectedOrgId && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/35 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 bg-[#fbfaf8] px-6 py-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                  Privacy-Safe Technical Diagnostics
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900">
                    {diagnostics?.organization.name || (diagError ? 'Diagnostics Unavailable' : 'Loading organization...')}
                  </h3>
                  {diagnostics && (
                    diagnostics.organization.support_access_active ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        30m Support Access Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-stone-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        Control-Plane Only
                      </span>
                    )
                  )}
                </div>
                {diagnostics?.organization.domain && (
                  <div className="mt-0.5 text-xs text-slate-500">
                    {diagnostics.organization.domain} · {diagnostics.organization.plan.toUpperCase()} Plan
                    {diagnostics.organization.account_manager_email
                      ? ` · Manager: ${diagnostics.organization.account_manager_email}`
                      : ''}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedOrgId(null);
                  setDiagnostics(null);
                  setDiagError('');
                }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-stone-100 hover:text-slate-900"
                aria-label="Close diagnostics"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {diagLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Loading privacy-safe telemetry...
                </div>
              ) : diagError || !diagnostics ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-center">
                  <div className="text-sm font-semibold text-rose-800">
                    {diagError || 'Could not load organization diagnostics.'}
                  </div>
                  <p className="mt-1 text-xs text-rose-600">
                    Check your connection or retry loading privacy-safe telemetry.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectedOrgId && void openDiagnostics(selectedOrgId)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-teal-200/80 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-900">
                    {diagnostics.privacy_notice}
                  </div>

                  {/* Telemetry Grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-stone-200 bg-[#fbfaf8] p-3.5">
                      <div className="text-xs text-slate-500">Protected Requests</div>
                      <div className="mt-1 text-xl font-bold text-slate-900">
                        {diagnostics.telemetry.total_protected_requests}
                      </div>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-[#fbfaf8] p-3.5">
                      <div className="text-xs text-slate-500">Blocked / Flagged</div>
                      <div className="mt-1 text-xl font-bold text-rose-700">
                        {diagnostics.telemetry.blocked_requests}
                      </div>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-[#fbfaf8] p-3.5">
                      <div className="text-xs text-slate-500">Gateway API Calls</div>
                      <div className="mt-1 text-xl font-bold text-slate-900">
                        {diagnostics.telemetry.total_gateway_requests}
                      </div>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-[#fbfaf8] p-3.5">
                      <div className="text-xs text-slate-500">Tokens Used</div>
                      <div className="mt-1 text-xl font-bold text-slate-900">
                        {diagnostics.telemetry.total_tokens_used.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* Gateway Tenants & API Keys */}
                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Gateway API Tenants
                    </h4>
                    {diagnostics.gateway_tenants.length === 0 ? (
                      <div className="rounded-xl border border-stone-200 p-4 text-xs text-slate-500">
                        No Gateway API tenants created by this organization yet.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {diagnostics.gateway_tenants.map((t) => (
                          <div
                            key={t.tenant_id}
                            className="flex items-center justify-between rounded-xl border border-stone-200 p-3.5 text-xs"
                          >
                            <div>
                              <div className="font-semibold text-slate-900">{t.name}</div>
                              <div className="mt-0.5 text-slate-500">
                                {t.requests_used} / {t.monthly_request_limit} requests · {t.active_keys} active keys
                              </div>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-semibold ${
                                t.is_active
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {t.is_active ? 'Active' : 'Disabled'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recent Support Tickets */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Recent Support Tickets
                      </h4>
                      <Link
                        to="/admin/support"
                        className="text-xs font-semibold text-teal-700 hover:underline"
                      >
                        Open Support Inbox →
                      </Link>
                    </div>
                    {diagnostics.recent_tickets.length === 0 ? (
                      <div className="rounded-xl border border-stone-200 p-4 text-xs text-slate-500">
                        No support tickets submitted by this organization.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {diagnostics.recent_tickets.map((tk) => (
                          <div
                            key={tk.id}
                            className="flex items-center justify-between rounded-xl border border-stone-200 p-3 text-xs"
                          >
                            <div className="min-w-0 pr-3">
                              <div className="truncate font-semibold text-slate-900">{tk.subject}</div>
                              <div className="text-slate-500">{tk.category}</div>
                            </div>
                            <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-0.5 font-semibold capitalize text-slate-700">
                              {tk.status.replace('_', ' ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
