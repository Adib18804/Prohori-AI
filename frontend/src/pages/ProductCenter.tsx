import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Bell, LifeBuoy, BarChart3, Send, Check, Code2, Search } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

type Notice = { id: string; title: string; body: string; read: boolean; created_at: string; kind?: string; ends_at?: string | null };
type Ticket = { id: string; subject: string; message: string; status: string; reply?: string; created_at: string };

export default function ProductCenter() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const { token } = useAuth();
  const support = pathname === '/support';
  const [notices, setNotices] = useState<Notice[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [subject, setSubject] = useState(params.get('category') === 'feedback' ? 'Product feedback' : '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const loadVersion = useRef(0);
  const [ticketQuery, setTicketQuery] = useState('');
  const [ticketStatus, setTicketStatus] = useState('all');
  const [noticeFilter, setNoticeFilter] = useState<'all' | 'unread'>('all');
  const visibleNotices = notices.filter(n => noticeFilter === 'all' || !n.read);
  const filteredTickets = tickets.filter(t =>
    (ticketStatus === 'all' || t.status.toLowerCase() === ticketStatus) &&
    (t.subject + ' ' + t.message).toLowerCase().includes(ticketQuery.trim().toLowerCase())
  );
  const ticketStatuses = [...new Set(tickets.map(t => t.status.toLowerCase()))].sort();
  const request = async (path: string, options: RequestInit = {}) => {
    const response = await fetch(`${API_BASE_URL}/product${path}`, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error('Could not complete the request. Please try again.');
    return response.json();
  };
  const load = async () => {
    const version = ++loadVersion.current;
    setError('');
    try {
      if (support) {
        const data = await request('/support/tickets');
        if (version === loadVersion.current) setTickets(data);
      } else {
        const data = await request('/notifications');
        if (version === loadVersion.current) setNotices(data);
      }
    } catch { if (version === loadVersion.current) setError('Unable to load this page. Please try again.'); }
    finally { if (version === loadVersion.current) setLoading(false); }
  };
  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setTicketQuery('');
    setTicketStatus('all');
    setNoticeFilter('all');
    setNotices([]);
    setTickets([]);
    void load();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 30000);
    return () => { window.clearInterval(interval); ++loadVersion.current; };
  }, [token, support]);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await request('/support/tickets', { method: 'POST', body: JSON.stringify({ subject, message }) });
      setSubject(''); setMessage(''); await load();
    } catch { setError('Could not submit your ticket. Please try again.'); }
    finally { setBusy(false); }
  };
  const markRead = async (id: string) => {
    try { await request(`/notifications/${id}/read`, { method: 'POST' }); window.dispatchEvent(new Event('notifications-updated')); await load(); }
    catch { setError('Could not mark notification as read.'); }
  };
  return <main className="min-h-full bg-[#fbfaf8] px-4 py-7 text-slate-900 sm:px-8 sm:py-10"><div className="mx-auto max-w-4xl">
    <div className="mb-7"><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Your workspace</p><h1 className="mt-2 text-3xl font-bold tracking-tight">{support ? 'Support center' : 'Notifications'}</h1><p className="mt-2 text-slate-600">{support ? 'Send a request and follow the team’s replies.' : 'Review updates and replies from the Prohori team.'}</p></div>
    {error && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-800">{error} <button className="underline" onClick={() => void load()}>Retry</button></div>}
    {support && <form onSubmit={submit} className="mb-6 space-y-4 rounded-2xl border border-stone-200 bg-white p-6">
      <h2 className="flex items-center gap-2 font-semibold"><LifeBuoy size={20} className="text-teal-700"/> New support ticket</h2>
      <label className="block text-sm font-medium">Subject<input required minLength={3} maxLength={160} value={subject} onChange={e => setSubject(e.target.value)} className="mt-2 w-full rounded-xl border border-stone-300 bg-white p-3" /></label>
      <label className="block text-sm font-medium">Message<textarea required minLength={10} maxLength={4000} rows={4} value={message} onChange={e => setMessage(e.target.value)} className="mt-2 w-full rounded-xl border border-stone-300 bg-white p-3" /></label>
      <button disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white disabled:opacity-50"><Send size={16}/> {busy ? 'Sending…' : 'Submit ticket'}</button>
    </form>}
    <section className="space-y-3"><h2 className="flex items-center gap-2 font-semibold">{support ? <LifeBuoy size={18}/> : <Bell size={18}/>} {support ? 'Your tickets' : 'Your updates'}</h2>
      {!support && <div className="flex gap-2" aria-label="Notification filters">
        {(['all', 'unread'] as const).map(f => <button type="button" key={f} aria-pressed={noticeFilter === f} onClick={() => setNoticeFilter(f)} className={`rounded-full border px-4 py-2 text-sm font-medium capitalize ${noticeFilter === f ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-200 bg-white text-slate-700'}`}>{f}</button>)}
      </div>}
      {support && tickets.length > 0 && <div className="flex flex-wrap gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <label className="flex min-h-11 min-w-40 flex-1 items-center gap-2 rounded-xl border border-stone-300 px-3 text-slate-500"><Search size={17}/><input aria-label="Search tickets" placeholder="Search tickets" value={ticketQuery} onChange={e => setTicketQuery(e.target.value)} className="w-full bg-transparent text-sm text-slate-900 outline-none"/></label>
        <select aria-label="Filter ticket status" value={ticketStatus} onChange={e => setTicketStatus(e.target.value)} className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm"><option value="all">All statuses</option>{ticketStatuses.map(s => <option key={s} value={s}>{s}</option>)}</select>
      </div>}
      {loading ? <p role="status" className="rounded-2xl bg-white p-5 text-slate-600">Loading…</p> : error ? null : support ? (filteredTickets.length ? filteredTickets.map(t => <article key={t.id} className="rounded-2xl border border-stone-200 bg-white p-5"><div className="flex justify-between gap-3"><h3 className="font-semibold">{t.subject}</h3><span className="text-sm capitalize text-teal-700">{t.status}</span></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{t.message}</p>{t.reply && <p className="mt-3 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">Team reply: {t.reply}</p>}</article>) : <p className="rounded-2xl bg-white p-5 text-slate-600">{tickets.length ? 'No tickets match your filters.' : 'No support tickets yet.'}</p>) : (visibleNotices.length ? visibleNotices.map(n => <article key={n.id} className={`rounded-2xl border p-5 ${noticeTone(n.kind)}`}><h3 className="font-semibold">{n.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm">{n.body}</p><p className="mt-2 text-xs">{new Date(n.created_at).toLocaleString()}</p>{n.ends_at && <p className="mt-2 text-sm">Ends: {new Date(n.ends_at).toLocaleString()}</p>}{!n.read && <button onClick={() => void markRead(n.id)} className={`mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${n.kind === 'warning' ? 'bg-amber-600 text-white hover:bg-amber-700' : 'text-teal-700 hover:bg-teal-50'}`}><Check size={14}/> {n.kind === 'warning' ? 'Acknowledge' : 'Mark as read'}</button>}</article>) : <p className="rounded-2xl bg-white p-5 text-slate-600">{notices.length ? 'No notifications match this filter.' : 'You have no notifications yet.'}</p>)}
    </section>
    <div className="mt-6 flex flex-wrap gap-4 text-sm font-semibold text-teal-700"><Link to="/billing" className="inline-flex items-center gap-1"><BarChart3 size={16}/> Usage & billing</Link><Link to="/developers" className="inline-flex items-center gap-1"><Code2 size={16}/> Developer portal</Link></div>
  </div></main>;
}

function noticeTone(kind?: string) {
  switch (kind) {
    case 'warning': return 'border-amber-200 bg-amber-50 text-amber-950';
    case 'temporary': return 'border-orange-200 bg-orange-50 text-orange-950';
    case 'permanent': return 'border-red-200 bg-red-50 text-red-950';
    case 'restored': return 'border-emerald-200 bg-emerald-50 text-emerald-950';
    default: return 'border-stone-200 bg-white text-slate-900';
  }
}
