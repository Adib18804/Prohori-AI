import { useCallback, useEffect, useState } from 'react';
import { KeyRound, RefreshCw, Search, ShieldAlert, Trash2, Check, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';
import UserHoverCard from '@/components/ui/UserHoverCard';

interface AdminGatewayKey {
  id: string;
  name: string;
  prefix: string;
  is_revoked: boolean;
  created_at: string | null;
  last_used_at: string | null;
}

interface AdminGatewayTenant {
  id: string;
  name: string;
  owner_user_id: string;
  owner_email: string;
  owner_username: string;
  monthly_request_limit: number;
  is_active: boolean;
  created_at: string | null;
  usage: {
    requests: number;
    total_tokens: number;
    blocked: number;
    failed: number;
  };
  keys: AdminGatewayKey[];
}

export default function ApiKeysTab() {
  const { token, logout } = useAuth();
  const [tenants, setTenants] = useState<AdminGatewayTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [quotaValue, setQuotaValue] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadTenants = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/gateway/tenants`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        throw new Error('Session expired. Please sign in again.');
      }
      if (!res.ok) throw new Error('Failed to load API tenants.');
      const data = await res.json();
      setTenants(Array.isArray(data.tenants) ? data.tenants : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load API keys.');
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    void loadTenants();
  }, [loadTenants]);

  const handleSaveQuota = async (tenantId: string) => {
    if (!token) return;
    const parsed = Number(quotaValue);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError('Monthly quota must be a non-negative number.');
      return;
    }
    setBusyId(tenantId);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/gateway/tenants/${tenantId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ monthly_request_limit: Math.floor(parsed) }),
      });
      if (!res.ok) throw new Error('Failed to update quota.');
      setEditingTenantId(null);
      await loadTenants();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update quota.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleTenant = async (tenant: AdminGatewayTenant) => {
    if (!token) return;
    setBusyId(tenant.id);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/gateway/tenants/${tenant.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ is_active: !tenant.is_active }),
      });
      if (!res.ok) throw new Error('Failed to update tenant status.');
      await loadTenants();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update tenant status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    if (!token || !window.confirm('Revoke this API key?')) return;
    setBusyId(keyId);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/gateway/keys/${keyId}/revoke`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to revoke API key.');
      await loadTenants();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to revoke API key.');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = tenants.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.owner_email.toLowerCase().includes(q) ||
      t.owner_username.toLowerCase().includes(q) ||
      t.name.toLowerCase().includes(q) ||
      t.keys.some((k) => k.prefix.toLowerCase().includes(q) || k.name.toLowerCase().includes(q))
    );
  });

  const totalKeys = tenants.reduce((acc, t) => acc + t.keys.length, 0);
  const activeKeys = tenants.reduce((acc, t) => acc + t.keys.filter((k) => !k.is_revoked).length, 0);
  const totalRequests = tenants.reduce((acc, t) => acc + t.usage.requests, 0);
  const totalBlocked = tenants.reduce((acc, t) => acc + t.usage.blocked, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-6 sm:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">API Keys & Tenants</h1>
          <p className="mt-1 text-sm text-slate-600">
            See which organizations or users created gateway keys, inspect usage, adjust quotas, or revoke keys.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadTenants()}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 self-start rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-stone-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Workspaces / Tenants</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{tenants.length}</p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Active / Total Keys</p>
          <p className="mt-2 text-2xl font-bold text-teal-700">
            {activeKeys} <span className="text-sm font-normal text-slate-500">/ {totalKeys}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Monthly API Requests</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{totalRequests.toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Monthly Blocked Prompts</p>
          <p className="mt-2 text-2xl font-bold text-rose-700">{totalBlocked.toLocaleString()}</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by email, username, workspace, or key prefix…"
          className="min-h-11 w-full rounded-xl border border-stone-200 bg-white pl-9 pr-4 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
        />
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading gateway tenants and API keys…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-slate-500">
          No gateway tenants or API keys found.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((tenant) => (
            <section
              key={tenant.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs transition-all duration-150 hover:border-teal-300 hover:shadow-md"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-stone-100 pb-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">{tenant.name}</h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        tenant.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
                      }`}
                    >
                      {tenant.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Owner:{' '}
                    <UserHoverCard
                      username={tenant.owner_username}
                      email={tenant.owner_email}
                      role="client_admin"
                      status={tenant.is_active ? 'active' : 'inactive'}
                      isOwner
                      subtitle={tenant.name}
                      meta={[
                        {
                          label: 'Requests',
                          value: `${tenant.usage.requests.toLocaleString()} / ${tenant.monthly_request_limit.toLocaleString()}`,
                        },
                        { label: 'Tokens', value: tenant.usage.total_tokens.toLocaleString() },
                        { label: 'Blocked', value: String(tenant.usage.blocked) },
                        { label: 'Keys', value: `${tenant.keys.filter((k) => !k.is_revoked).length} active` },
                      ]}
                    >
                      <span className="cursor-default font-semibold text-slate-900 transition-colors hover:text-teal-800">
                        {tenant.owner_username}
                      </span>
                    </UserHoverCard>{' '}
                    ({tenant.owner_email})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="rounded-xl bg-[#fbfaf8] px-3 py-2 border border-stone-200">
                    <span className="text-slate-500">Requests:</span>{' '}
                    <span className="font-bold text-slate-900">
                      {tenant.usage.requests.toLocaleString()} / {tenant.monthly_request_limit.toLocaleString()}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#fbfaf8] px-3 py-2 border border-stone-200">
                    <span className="text-slate-500">Tokens:</span>{' '}
                    <span className="font-bold text-slate-900">{tenant.usage.total_tokens.toLocaleString()}</span>
                  </div>
                  <div className="rounded-xl bg-rose-50 px-3 py-2 border border-rose-200 text-rose-900">
                    <ShieldAlert className="mr-1 inline h-3.5 w-3.5" />
                    Blocked: <span className="font-bold">{tenant.usage.blocked}</span>
                  </div>

                  {editingTenantId === tenant.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        value={quotaValue}
                        onChange={(e) => setQuotaValue(e.target.value)}
                        className="w-24 rounded-lg border border-stone-300 px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busyId === tenant.id}
                        onClick={() => void handleSaveQuota(tenant.id)}
                        className="rounded-lg bg-teal-700 p-1.5 text-white hover:bg-teal-800"
                        aria-label="Save quota"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTenantId(null)}
                        className="rounded-lg border border-stone-300 p-1.5 text-slate-600 hover:bg-stone-50"
                        aria-label="Cancel quota edit"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTenantId(tenant.id);
                        setQuotaValue(String(tenant.monthly_request_limit));
                      }}
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-stone-50"
                    >
                      Edit Quota
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyId === tenant.id}
                    onClick={() => void handleToggleTenant(tenant)}
                    className={`rounded-lg border px-3 py-1.5 font-semibold ${
                      tenant.is_active
                        ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                    }`}
                  >
                    {tenant.is_active ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {tenant.keys.length === 0 ? (
                  <p className="text-xs text-slate-500">No API keys created for this workspace yet.</p>
                ) : (
                  tenant.keys.map((k) => (
                    <div
                      key={k.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-stone-200 bg-[#fbfaf8] px-3.5 py-2.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <KeyRound className="h-3.5 w-3.5 text-teal-700" />
                        <span className="font-semibold text-slate-900">{k.name}</span>
                        <code className="rounded bg-white px-2 py-0.5 font-mono text-slate-700 border border-stone-200">
                          {k.prefix}…
                        </code>
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            k.is_revoked ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {k.is_revoked ? 'Revoked' : 'Active'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span>
                          Created {k.created_at ? new Date(k.created_at).toLocaleDateString() : '—'}
                          {k.last_used_at ? ` · Last used ${new Date(k.last_used_at).toLocaleString()}` : ' · Never used'}
                        </span>
                        {!k.is_revoked && (
                          <button
                            type="button"
                            disabled={busyId === k.id}
                            onClick={() => void handleRevokeKey(k.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 font-semibold text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" /> Revoke
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
