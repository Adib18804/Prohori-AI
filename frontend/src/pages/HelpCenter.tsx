import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronDown, LifeBuoy, Search } from 'lucide-react';

const articles = [
  { title: 'Getting started', category: 'Workspace', body: 'Open your profile to review your account details. Use Settings to review your preferences, and visit Notifications for account updates.' },
  { title: 'Understanding your plan', category: 'Billing', body: 'Open Usage & billing to see your current plan and remaining allowance. The demo checkout is simulated and does not charge a card.' },
  { title: 'Finding notifications', category: 'Workspace', body: 'Use the notification bell or open Notifications from the workspace menu. You can mark individual notices as read there.' },
  { title: 'Contacting support', category: 'Support', body: 'Open Support center, enter a subject and describe the issue. Your submitted tickets and any team replies appear on the same page.' },
];

export default function HelpCenter() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const filtered = useMemo(() => articles.filter(a =>
    (category === 'All' || a.category === category) &&
    (a.title + ' ' + a.body).toLowerCase().includes(query.trim().toLowerCase())
  ), [query, category]);
  return <main className="min-h-full bg-[#fbfaf8] px-4 py-8 text-slate-900 sm:px-8 sm:py-12">
    <div className="mx-auto max-w-4xl">
      <div className="rounded-3xl border border-teal-100 bg-gradient-to-br from-white to-teal-50 p-6 sm:p-9">
        <div className="flex items-center gap-2 text-sm font-semibold text-teal-800"><BookOpen size={18}/> Help center</div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">How can we help?</h1>
        <p className="mt-2 text-slate-600">Find guides for your Prohori workspace.</p>
        <label className="mt-6 flex min-h-12 items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 text-slate-500">
          <Search size={19}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search help articles" className="w-full bg-transparent text-sm text-slate-900 outline-none" />
        </label>
      </div>
      <div className="my-5 flex flex-wrap gap-2" aria-label="Article categories">
        {['All', 'Workspace', 'Billing', 'Support'].map(c => <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`rounded-full border px-4 py-2 text-sm font-medium ${category === c ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-200 bg-white text-slate-700'}`}>{c}</button>)}
      </div>
      <section className="space-y-3" aria-label="Help articles">
        {filtered.length ? filtered.map(a => <details key={a.title} className="group rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">{a.title}<ChevronDown size={18} className="text-teal-700 transition group-open:rotate-180"/></summary>
          <p className="mt-3 text-sm leading-6 text-slate-600">{a.body}</p>
        </details>) : <p className="rounded-xl bg-white p-5 text-slate-600">No articles found. Try another search.</p>}
      </section>
      <Link to="/support" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800"><LifeBuoy size={17}/> Contact support</Link>
    </div>
  </main>;
}
