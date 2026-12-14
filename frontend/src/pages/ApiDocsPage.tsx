import { ArrowUpRight, BookOpen, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import { API_ORIGIN } from '@/config/api';

export default function ApiDocsPage() {
  const docsUrl = `${API_ORIGIN}/docs`;

  return (
    <div className="min-h-screen bg-[#f3f4fb] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pb-10 pt-28 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-col gap-4 rounded-3xl border border-indigo-100 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">
              <ShieldCheck className="h-4 w-4" /> Prohori AI API
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Interactive API documentation</h1>
            <p className="mt-2 max-w-2xl text-slate-600">Live endpoint reference generated from the deployed FastAPI service. Protected endpoints still require authentication.</p>
          </div>
          <a href={docsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700">
            Open in new tab <ArrowUpRight className="h-4 w-4" />
          </a>
        </header>
        <section className="overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm" aria-label="Swagger API reference">
          <iframe title="Prohori AI Swagger API documentation" src={docsUrl} className="h-[78vh] min-h-[620px] w-full border-0" />
        </section>
        <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-slate-600"><BookOpen className="mt-1 h-4 w-4 shrink-0 text-indigo-600" />If the embedded reference does not load, open it in a new tab. Use only the demo account and synthetic prompts during judging.</p>
      </main>
    </div>
  );
}
