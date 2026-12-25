import { ArrowUpRight, BookOpen, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import { API_ORIGIN } from '@/config/api';

export default function ApiDocsPage() {
  const docsUrl = `${API_ORIGIN}/docs`;

  return (
    <div className="min-h-screen bg-[#fbfaf8] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pb-10 pt-28 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-stone-200 bg-[#f3f2ee] px-3 py-1 text-xs font-semibold text-teal-800">
              <ShieldCheck className="h-4 w-4 text-teal-700" /> Prohori AI · OpenAPI Reference
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Interactive API Documentation
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Live FastAPI Swagger reference covering the Security Assessment API (<code className="rounded bg-[#f3f2ee] px-1.5 py-0.5 text-xs">POST /api/v1/gateway/assess</code>), tenant API key lifecycle, multi-tenant company workspaces, and Control Plane diagnostics.
            </p>
          </div>
          <a
            href={docsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            Open in new tab <ArrowUpRight className="h-4 w-4" />
          </a>
        </header>
        <section
          className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs"
          aria-label="Swagger API reference"
        >
          <iframe
            title="Prohori AI Swagger API documentation"
            src={docsUrl}
            className="h-[78vh] min-h-[620px] w-full border-0"
          />
        </section>
        <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-slate-600">
          <BookOpen className="mt-1 h-4 w-4 shrink-0 text-teal-700" />
          If the embedded reference does not load in your browser, use "Open in new tab" above. Authenticated endpoints require a JWT Bearer token or a SHA-256 tenant API key.
        </p>
      </main>
    </div>
  );
}
