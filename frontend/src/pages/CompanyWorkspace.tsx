import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Users, BarChart3, LifeBuoy, MessageSquare, ArrowRight, ClipboardCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

type Member = { id: string; name: string; email: string };
type Workspace = { name: string; contact: string; members: Member[]; setupDone: boolean; feedback: { text: string; date: string }[] };
const empty: Workspace = { name: '', contact: '', members: [], setupDone: false, feedback: [] };

export default function CompanyWorkspace() {
  const { user, token } = useAuth();
  const [usage, setUsage] = useState<{ debates_used: number; monthly_debates: number; debates_remaining: number; plan_name: string } | null>(null);
  const [usageError, setUsageError] = useState(false);
  const key = user?.id ? `prohori-company-preview:${user.id}` : null;
  const [workspace, setWorkspace] = useState<Workspace>(empty);
  const [tab, setTab] = useState('Overview');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [feedback, setFeedback] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (tab !== 'Usage' || !token) return;
    const controller = new AbortController();
    setUsage(null); setUsageError(false);
    void fetch(`${API_BASE_URL}/billing/usage`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { if (!controller.signal.aborted) setUsage(data); })
      .catch(() => { if (!controller.signal.aborted) setUsageError(true); });
    return () => controller.abort();
  }, [tab, token]);
  useEffect(() => {
    setWorkspace(empty); setName(''); setContact(''); setNotice(''); setTab('Overview');
    if (!key) return;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const data = JSON.parse(raw) as Partial<Workspace>;
      const next: Workspace = { name: typeof data.name === 'string' ? data.name : '', contact: typeof data.contact === 'string' ? data.contact : '', members: Array.isArray(data.members) ? data.members.filter(m => m && typeof m.id === 'string' && typeof m.name === 'string' && typeof m.email === 'string') : [], setupDone: data.setupDone === true, feedback: Array.isArray(data.feedback) ? data.feedback.filter(f => f && typeof f.text === 'string' && typeof f.date === 'string') : [] };
      setWorkspace(next); setName(next.name); setContact(next.contact);
    } catch { setNotice('Saved preview could not be loaded.'); }
  }, [key]);
  const save = (next: Workspace) => {
    if (!key) { setNotice('Account information is unavailable.'); return false; }
    try { localStorage.setItem(key, JSON.stringify(next)); setWorkspace(next); setNotice('Preview saved in this browser.'); return true; }
    catch { setNotice('Browser storage is unavailable.'); return false; }
  };
  const saveProfile = (e: FormEvent) => { e.preventDefault(); if (name.trim()) save({ ...workspace, name: name.trim(), contact: contact.trim(), setupDone: true }); };
  const addMember = (e: FormEvent) => {
    e.preventDefault();
    if (workspace.members.some(m => m.email.toLowerCase() === memberEmail.trim().toLowerCase())) { setNotice('This contact is already listed.'); return; }
    if (memberName.trim() && save({ ...workspace, members: [...workspace.members, { id: crypto.randomUUID(), name: memberName.trim(), email: memberEmail.trim() }] })) { setMemberName(''); setMemberEmail(''); }
  };
  const addFeedback = (e: FormEvent) => {
    e.preventDefault();
    if (feedback.trim() && save({ ...workspace, feedback: [{ text: feedback.trim(), date: new Date().toISOString() }, ...workspace.feedback] })) setFeedback('');
  };
  const tabs = ['Overview', 'Setup', 'Team', 'Usage', 'Support', 'Feedback'];
  const input = 'mt-2 w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-slate-900';
  const button = 'rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800';
  return <main className="min-h-full bg-[#fbfaf8] px-4 py-8 text-slate-900 sm:px-8 sm:py-10"><div className="mx-auto max-w-5xl">
    <p className="flex items-center gap-2 text-sm font-semibold text-teal-700"><Building2 size={18}/> Company workspace</p>
    <h1 className="mt-2 text-3xl font-bold tracking-tight">{workspace.name || 'Workspace overview'}</h1>
    <p className="mt-2 text-sm text-slate-600">Company workspace preview. Changes here are stored only in this browser and do not create shared accounts or invitations.</p>
    <nav aria-label="Workspace sections" className="my-6 flex flex-wrap gap-2">
      {tabs.map(t => <button type="button" key={t} aria-pressed={tab === t} onClick={() => { setTab(t); setNotice(''); }} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${tab === t ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-200 bg-white text-slate-700'}`}>{t}</button>)}
    </nav>
    {notice && <p role="status" className="mb-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}
    {tab === 'Overview' && <section className="grid gap-4 sm:grid-cols-2">
      {[
        { title: 'Company setup', text: workspace.setupDone ? 'Profile complete' : 'Add your company details', icon: ClipboardCheck, target: 'Setup' },
        { title: 'Team directory', text: `${workspace.members.length} local contacts`, icon: Users, target: 'Team' },
        { title: 'Usage', text: 'View your account usage', icon: BarChart3, target: 'Usage' },
        { title: 'Support', text: 'Find help and tickets', icon: LifeBuoy, target: 'Support' },
      ].map(item => <button key={item.title} onClick={() => setTab(item.target)} className="flex items-center gap-4 rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700"><item.icon size={22}/></span><span className="flex-1"><strong className="block">{item.title}</strong><span className="text-sm text-slate-600">{item.text}</span></span><ArrowRight size={17} className="text-teal-700"/>
      </button>)}
    </section>}
    {tab === 'Setup' && <form onSubmit={saveProfile} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6">
      <h2 className="text-xl font-semibold">Company onboarding</h2>
      <label className="block text-sm font-medium">Company name<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} className={input}/></label>
      <label className="block text-sm font-medium">Contact email<input required type="email" maxLength={254} value={contact} onChange={e => setContact(e.target.value)} className={input}/></label>
      <button className={button}>Save company preview</button>
    </form>}
    {tab === 'Team' && <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6">
      <h2 className="text-xl font-semibold">Team directory</h2><p className="text-sm text-slate-600">Local contact list for planning. Adding a contact does not send an invitation.</p>
      <form onSubmit={addMember} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Name<input required maxLength={100} value={memberName} onChange={e => setMemberName(e.target.value)} className={input}/></label>
        <label className="text-sm font-medium">Email<input required type="email" maxLength={254} value={memberEmail} onChange={e => setMemberEmail(e.target.value)} className={input}/></label>
        <button className={button}>Add contact</button>
      </form>
      {workspace.members.map(m => <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 p-3"><span><strong className="block text-sm">{m.name}</strong><span className="text-sm text-slate-600">{m.email}</span></span><button onClick={() => save({ ...workspace, members: workspace.members.filter(v => v.id !== m.id) })} className="text-sm font-semibold text-rose-700">Remove</button></div>)}
    </section>}
    {tab === 'Usage' && <section className="rounded-2xl border border-stone-200 bg-white p-6"><h2 className="text-xl font-semibold">Usage summary</h2><p className="mt-2 text-sm text-slate-600">Account usage is shown here. Company-wide reporting is unavailable in this preview.</p>
      {usageError ? <p role="alert" className="mt-3 text-sm text-red-700">Usage could not be loaded.</p> : usage ? <div className="mt-4 rounded-xl bg-teal-50 p-4"><strong>{usage.plan_name}</strong><p className="text-sm">{usage.debates_used} of {usage.monthly_debates} requests used · {usage.debates_remaining} remaining</p></div> : <p role="status" className="mt-3 text-sm">Loading usage…</p>}
      <Link to="/billing" className={`${button} mt-4 inline-flex items-center gap-2`}>Open usage & billing <ArrowRight size={16}/></Link></section>}
    {tab === 'Support' && <section className="rounded-2xl border border-stone-200 bg-white p-6"><h2 className="text-xl font-semibold">Support workflow</h2><p className="mt-2 text-sm text-slate-600">Submit a ticket, follow replies or browse help articles.</p><div className="mt-4 flex flex-wrap gap-3"><Link to="/support" className={button}>Open support center</Link><Link to="/help" className="rounded-xl border border-stone-300 px-4 py-3 text-sm font-semibold">Browse help</Link></div></section>}
    {tab === 'Feedback' && <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6"><h2 className="flex items-center gap-2 text-xl font-semibold"><MessageSquare size={20}/> Feedback notes</h2><p className="text-sm text-slate-600">Save a local note. To send feedback to the team, use Support center.</p>
      <form onSubmit={addFeedback} className="space-y-3"><label className="block text-sm font-medium">Your note<textarea required maxLength={4000} value={feedback} onChange={e => setFeedback(e.target.value)} className={input} rows={4}/></label><button className={button}>Save note</button></form>
      {workspace.feedback.map((f, i) => <article key={`${f.date}-${i}`} className="rounded-xl bg-stone-50 p-3"><p className="whitespace-pre-wrap text-sm">{f.text}</p><p className="mt-2 text-xs text-slate-500">{new Date(f.date).toLocaleString()}</p></article>)}
      <Link to="/support?category=feedback" className="inline-block text-sm font-semibold text-teal-700">Send feedback through support</Link>
    </section>}
  </div></main>;
}
