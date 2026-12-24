import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

const steps = [
  { id: 'profile', title: 'Review your profile', description: 'Check your account details and workspace preferences.', href: '/profile' },
  { id: 'plan', title: 'Review your plan', description: 'See your current allowance and subscription information.', href: '/billing' },
  { id: 'docs', title: 'Explore documentation', description: 'Find integration information in the developer portal.', href: '/developers' },
  { id: 'help', title: 'Find support resources', description: 'Browse guides and learn how to contact the team.', href: '/help' },
];

export default function GettingStarted() {
  const { user } = useAuth();
  const storageKey = user?.id ? `prohori-onboarding-steps:${user.id}` : null;
  const [completed, setCompleted] = useState<string[]>([]);
  useEffect(() => {
    setCompleted([]);
    if (!storageKey) return;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) setCompleted(saved.filter((v): v is string => typeof v === 'string' && steps.some(s => s.id === v)));
    } catch { /* Start with an empty checklist when storage is unavailable. */ }
  }, [storageKey]);
  const toggle = (id: string) => {
    const next = completed.includes(id) ? completed.filter(v => v !== id) : [...completed, id];
    setCompleted(next);
    try { if (storageKey) localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep session state. */ }
  };
  return <main className="min-h-full bg-[#fbfaf8] px-4 py-8 text-slate-900 sm:px-8 sm:py-12">
    <div className="mx-auto max-w-4xl">
      <div className="rounded-3xl border border-teal-100 bg-gradient-to-br from-white to-teal-50 p-6 sm:p-9">
        <p className="flex items-center gap-2 text-sm font-semibold text-teal-800"><Sparkles size={18}/> Workspace setup</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">Getting started</h1>
        <p className="mt-2 text-slate-600">Follow this checklist to become familiar with your workspace.</p>
        <div className="mt-6 flex justify-between text-sm font-semibold text-teal-800"><span>Checklist progress</span><span>{completed.length} of {steps.length}</span></div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-teal-100"><div className="h-full rounded-full bg-teal-700 transition-all" style={{ width: `${completed.length / steps.length * 100}%` }}/></div>
      </div>
      <section className="mt-5 space-y-3" aria-label="Setup checklist">
        {steps.map(step => <article key={step.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <button type="button" onClick={() => toggle(step.id)} aria-pressed={completed.includes(step.id)} aria-label={`Mark ${step.title} ${completed.includes(step.id) ? 'incomplete' : 'complete'}`} className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700">
            {completed.includes(step.id) ? <CheckCircle2 size={22}/> : <Circle size={22}/>}
          </button>
          <div className="min-w-40 flex-1"><h2 className="font-semibold">{step.title}</h2><p className="mt-1 text-sm text-slate-600">{step.description}</p></div>
          <Link to={step.href} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700">Open <ArrowRight size={16}/></Link>
        </article>)}
      </section>
      <p className="mt-4 text-xs text-slate-500">Checklist progress is saved in this browser.</p>
    </div>
  </main>;
}
