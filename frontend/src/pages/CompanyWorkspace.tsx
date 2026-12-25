import { useEffect, useState, useCallback, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, Users, BarChart3, LifeBuoy, ArrowRight, MailPlus, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

type Member = { id: string; username: string; email: string; role: string; joined_at?: string };
type Invite = { id: string; email: string; role: string; status: string; created_at?: string };
type WorkspaceData = {
  workspace: { id: string; name: string; domain?: string; plan: string; seat_limit: number; monthly_quota: number } | null;
  members: Member[];
  invites: Invite[];
  usage: { seats_used: number; seat_limit: number; requests_used: number; monthly_quota: number } | null;
};

export default function CompanyWorkspace() {
  const { user, token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<WorkspaceData>({ workspace: null, members: [], invites: [], usage: null });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('Overview');
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'company_member' | 'company_admin'>('company_member');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadWorkspace = useCallback(async () => {
    if (!token) return;
    setLoading(true);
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

  const sendInvite = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const res = await fetch(`${API_BASE_URL}/company/invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(j.detail || 'Failed to send invitation.');
      return;
    }
    setNotice(j.message || 'Invitation sent via email.');
    setInviteEmail('');
    await loadWorkspace();
  };

  const tabs = ['Overview', 'Team', 'Usage', 'Support'];
  const input = 'mt-2 w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-slate-900';
  const button = 'rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800';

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
        <p className="flex items-center gap-2 text-sm font-semibold text-teal-700">
          <Building2 size={18} /> Multi-Tenant Company Workspace
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          {data.workspace ? data.workspace.name : 'Create your Company Workspace'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Role: <span className="font-semibold text-teal-800">{user?.role || 'user'}</span>
          {data.workspace?.domain ? ` · ${data.workspace.domain}` : ''}
        </p>

        {notice && <p role="status" className="mt-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

        {!data.workspace ? (
          <form onSubmit={createWorkspace} className="mt-6 space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Set up your organization</h2>
            <p className="text-sm text-slate-600">Create a shared workspace for your team, invite members via email, and track company-wide AI security usage.</p>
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
        ) : (
          <>
            <nav aria-label="Workspace sections" className="my-6 flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => setTab(t)}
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
                    <strong className="block">Team & Invitations</strong>
                    <span className="text-sm text-slate-600">{data.members.length} active members · {data.invites.filter((i) => i.status === 'pending').length} pending</span>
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
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-semibold"><MailPlus size={20} className="text-teal-700" /> Invite Team Member</h2>
                  <p className="text-sm text-slate-600">Sends a real email invitation with a join link.</p>
                </div>
                <form onSubmit={sendInvite} className="grid gap-3 sm:grid-cols-3">
                  <input required type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="colleague@company.com" className="rounded-xl border border-stone-300 bg-white p-3 text-sm sm:col-span-1" />
                  <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as 'company_member' | 'company_admin')} className="rounded-xl border border-stone-300 bg-white p-3 text-sm">
                    <option value="company_member">Company Member</option>
                    <option value="company_admin">Company Admin</option>
                  </select>
                  <button className={button}>Send Email Invite</button>
                </form>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-slate-700">Active Members ({data.members.length})</h3>
                  {data.members.map((m) => (
                    <div key={m.id} className="flex items-center justify-between rounded-xl bg-stone-50 p-3">
                      <div>
                        <strong className="block text-sm">{m.username}</strong>
                        <span className="text-xs text-slate-600">{m.email}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                        <ShieldCheck size={13} /> {m.role}
                      </span>
                    </div>
                  ))}
                </div>

                {data.invites.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-slate-700">Invitations</h3>
                    {data.invites.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between rounded-xl border border-stone-200 p-3 text-sm">
                        <span>{inv.email} ({inv.role})</span>
                        <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">{inv.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {tab === 'Usage' && (
              <section className="rounded-2xl border border-stone-200 bg-white p-6">
                <h2 className="text-xl font-semibold">Company-Wide Usage</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-teal-50 p-4">
                    <p className="text-xs font-semibold uppercase text-teal-800">Seats</p>
                    <p className="mt-1 text-2xl font-bold text-teal-950">{data.usage?.seats_used ?? 0} / {data.usage?.seat_limit ?? 25}</p>
                  </div>
                  <div className="rounded-xl bg-indigo-50 p-4">
                    <p className="text-xs font-semibold uppercase text-indigo-800">Total Requests</p>
                    <p className="mt-1 text-2xl font-bold text-indigo-950">{data.usage?.requests_used ?? 0} / {data.usage?.monthly_quota ?? 50000}</p>
                  </div>
                </div>
                <Link to="/billing" className={`${button} mt-5 inline-flex items-center gap-2`}>
                  Manage Plan & Demo Billing <ArrowRight size={16} />
                </Link>
              </section>
            )}

            {tab === 'Support' && (
              <section className="rounded-2xl border border-stone-200 bg-white p-6">
                <h2 className="flex items-center gap-2 text-xl font-semibold"><LifeBuoy size={20} className="text-teal-700" /> Dedicated Support</h2>
                <p className="mt-2 text-sm text-slate-600">Submit a ticket to your Prohori AI Account Manager or browse help articles.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link to="/support" className={button}>Open Support Center</Link>
                  <Link to="/help" className="rounded-xl border border-stone-300 px-4 py-3 text-sm font-semibold">Browse Help</Link>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
