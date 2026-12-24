import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';
import { Search } from 'lucide-react';

type Ticket = { id: string; subject: string; message: string; status: string; reply?: string; created_at: string };

export default function SupportAdmin() {
  const { token, logout } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const statuses = [...new Set(tickets.map(t => t.status.toLowerCase()))].sort();
  const visible = tickets.filter(t => (filter === 'all' || t.status.toLowerCase() === filter) &&
    (t.subject + ' ' + t.message).toLowerCase().includes(query.trim().toLowerCase()));
  const announce = async () => {
    setBusy(true); setStatus('');
    try {
      const response = await fetch(`${API_BASE_URL}/product/admin/announcements`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ title, body }) });
      if (response.status === 401) {
        logout();
        setStatus('Session expired. Please sign in again.');
        return;
      }
      if (!response.ok) throw new Error();
      setTitle(''); setBody(''); setStatus('Announcement published.');
    } catch { setStatus('Could not publish announcement.'); }
    finally { setBusy(false); }
  };
  const load = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/product/admin/support/tickets`, { headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401) {
        logout();
        setStatus('Session expired. Please sign in again.');
        return;
      }
      if (!response.ok) throw new Error();
      setTickets(await response.json());
    } catch { setStatus('Could not load support tickets.'); }
  };
  useEffect(() => { if (token) void load(); }, [token]);
  const send = async (id: string) => {
    setBusy(true); setStatus('');
    try {
      const response = await fetch(`${API_BASE_URL}/product/admin/support/tickets/${id}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ reply, status: 'resolved' }) });
      if (response.status === 401) {
        logout();
        setStatus('Session expired. Please sign in again.');
        return;
      }
      if (!response.ok) throw new Error();
      setSelected(null); setReply(''); setStatus('Reply sent.'); await load();
    } catch { setStatus('Could not send reply.'); }
    finally { setBusy(false); }
  };
  return <main className="space-y-5 p-5 sm:p-8 text-slate-900"><div><h1 className="text-2xl font-bold">Support inbox</h1><p className="mt-1 text-sm text-slate-600">Review requests and reply to users.</p></div>
    {status && <p role="status" className="rounded-xl bg-teal-50 p-3 text-sm text-teal-900">{status}</p>}
    <form onSubmit={e => { e.preventDefault(); if (window.confirm('Publish this announcement to users who receive product updates?')) void announce(); }} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
      <h2 className="font-semibold">Publish product announcement</h2>
      <input required minLength={3} maxLength={160} value={title} onChange={e => setTitle(e.target.value)} placeholder="Announcement title" className="w-full rounded-xl border border-stone-300 p-3" />
      <textarea required minLength={5} maxLength={4000} value={body} onChange={e => setBody(e.target.value)} placeholder="Announcement message" className="w-full rounded-xl border border-stone-300 p-3" />
      <button disabled={busy} className="rounded-xl bg-teal-700 px-4 py-2 text-white">Publish announcement</button>
    </form>
    {tickets.length > 0 && <div className="flex flex-wrap gap-3 rounded-2xl border border-stone-200 bg-white p-4">
      <label className="flex min-h-11 min-w-40 flex-1 items-center gap-2 rounded-xl border border-stone-300 px-3 text-slate-500"><Search size={17}/><input aria-label="Search support inbox" placeholder="Search support inbox" value={query} onChange={e => setQuery(e.target.value)} className="w-full bg-transparent text-sm text-slate-900 outline-none"/></label>
      <select aria-label="Filter support status" value={filter} onChange={e => setFilter(e.target.value)} className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm"><option value="all">All statuses</option>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select>
    </div>}
    {!visible.length && <p className="rounded-xl bg-white p-5 text-slate-600">{tickets.length ? 'No tickets match your filters.' : 'No support tickets to display.'}</p>}
    {visible.map(t => <article key={t.id} className="rounded-2xl border border-stone-200 bg-white p-5"><div className="flex justify-between gap-4"><h2 className="font-semibold">{t.subject}</h2><span className="text-sm text-teal-700">{t.status}</span></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{t.message}</p>
      {t.reply && <p className="mt-3 rounded-xl bg-teal-50 p-3 text-sm">Reply: {t.reply}</p>}
      {selected === t.id ? <form className="mt-4 space-y-3" onSubmit={e => { e.preventDefault(); void send(t.id); }}><textarea required maxLength={4000} value={reply} onChange={e => setReply(e.target.value)} className="w-full rounded-xl border border-stone-300 p-3" placeholder="Write your reply"/><button disabled={busy} className="rounded-xl bg-teal-700 px-4 py-2 text-white">Send and resolve</button> <button type="button" onClick={() => setSelected(null)} className="px-3 py-2">Cancel</button></form> : <button onClick={() => { setSelected(t.id); setReply(''); }} className="mt-3 text-sm font-semibold text-teal-700">Reply</button>}
    </article>)}
  </main>;
}
