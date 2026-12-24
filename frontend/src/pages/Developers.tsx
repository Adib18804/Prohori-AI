import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Code2, KeyRound, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import { API_ORIGIN } from '@/config/api';
import DeveloperKeyManager from '@/components/developers/DeveloperKeyManager';
import { useAuth } from '@/contexts/AuthContext';

const requestExample = `const PROHORI_API_BASE_URL = '${API_ORIGIN}';
const response = await fetch(PROHORI_API_BASE_URL + '/v1/security/check', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer ' + process.env.PROHORI_API_KEY,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    prompt: userMessage,
    language: 'en'
  })
});

const result = await response.json();

if (!response.ok) {
  // Fail closed: do not send the prompt to your LLM.
  throw new Error(result.detail?.message ?? 'Security check unavailable');
}

if (result.verdict === 'ALLOW') {
  // Only now call your own model from your backend.
} else {
  // BLOCK / REDACT: follow your application's policy; do not pass unchecked input.
}`;

const shellExample = `curl -X POST ${API_ORIGIN}/v1/security/check \\
  -H "Authorization: Bearer $PROHORI_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"prompt":"Explain what a firewall does.","language":"en"}'`;

export default function Developers() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#f3f4fb] text-slate-900">
      <Navbar />
      <motion.main initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.42 }} className="mx-auto max-w-6xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <button onClick={() => navigate(isAuthenticated ? '/chat' : '/')} className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:text-indigo-900">
          <ArrowLeft className="h-4 w-4" /> {isAuthenticated ? 'Back to Chat' : 'Back to Prohori'}
        </button>

        <div className="max-w-3xl rounded-[1.75rem] border border-indigo-100 bg-white/80 p-6 shadow-sm sm:p-9">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-sm font-semibold text-indigo-700">
            <Code2 className="h-4 w-4" /> Developer quickstart
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Add a security check before your LLM</h1>
          <p className="mt-5 text-lg leading-8 text-slate-600">
            Your backend sends a prompt to Prohori first. If the verdict is ALLOW, your backend can send it to your own chosen model.
            The check endpoint does not generate the chatbot's answer.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            { icon: KeyRound, title: '1. Create a key', text: 'Sign in, create a tenant key below or via POST /api/v1/gateway/keys, and store it as a backend environment secret.' },
            { icon: ShieldCheck, title: '2. Check the prompt', text: 'Call POST /v1/security/check from your server before sending the prompt to your own LLM.' },
            { icon: ArrowRight, title: '3. Follow the verdict', text: 'Only ALLOW proceeds to your model. For BLOCK, do not forward the prompt. For REDACT, follow your policy; for errors, fail closed.' },
          ].map(({ icon: Icon, title, text }) => (
            <motion.section
              key={title}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : ['1. Create a key', '2. Check the prompt', '3. Follow the verdict'].indexOf(title) * 0.06 }}
              className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-indigo-200 hover:shadow-md"
            >
              <Icon className="mb-4 h-5 w-5 text-indigo-600" />
              <h2 className="font-bold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
            </motion.section>
          ))}
        </div>

        <DeveloperKeyManager />

        <motion.section initial={reduceMotion ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: reduceMotion ? 0 : 0.35 }} className="mt-8 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-bold">Test with curl</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Run this from a trusted terminal. Set the key in your environment; never paste it into frontend code or commit it.</p>
          <pre className="developers-code developers-code--curl mt-4 overflow-x-auto rounded-xl bg-slate-950 p-4 text-sm leading-6"><code>{shellExample}</code></pre>
        </motion.section>

        <motion.section initial={reduceMotion ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: reduceMotion ? 0 : 0.35 }} className="mt-5 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-bold">Server-side integration pattern</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Keep the Prohori key on your server. This JavaScript example shows the decision flow; adapt it to your backend framework.</p>
          <pre className="developers-code mt-4 overflow-x-auto rounded-xl bg-slate-950 p-4 text-sm leading-6"><code>{requestExample}</code></pre>
        </motion.section>

        <motion.section initial={reduceMotion ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: reduceMotion ? 0 : 0.35 }} className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-7">
          <h2 className="font-bold text-amber-950">Prototype limits to know</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-amber-950/80">
            <li>Bangla and Banglish quality is still being evaluated; do not treat a confidence value as measured accuracy.</li>
            <li>A 503 means Prohori could not complete the assessment. Do not forward that prompt to your model.</li>
            <li>This endpoint checks one prompt at a time. Your app must handle conversation context and screen model output separately.</li>
            <li>Keep customer data out of testing until you have approved provider, privacy, retention, and security controls.</li>
          </ul>
        </motion.section>

        <div className="mt-8 flex flex-wrap gap-3">
          <button onClick={() => window.open(`${API_ORIGIN}/docs`, '_blank', 'noopener,noreferrer')} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700">
            Open API docs <ArrowRight className="h-4 w-4" />
          </button>
          {isAuthenticated ? (
            <>
              <button onClick={() => navigate('/billing')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50">
                Manage Plan / Billing
              </button>
              <button onClick={() => navigate('/chat')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50">
                Back to Chat
              </button>
            </>
          ) : (
            <button onClick={() => navigate('/chat')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50">
              Try the chat demo
            </button>
          )}
        </div>
      </motion.main>
      <footer className="border-t border-indigo-100 bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <Link to="/" className="font-bold text-slate-900 hover:text-indigo-700">Prohori AI</Link>
          <nav aria-label="Product and policy pages" className="flex flex-wrap gap-x-5 gap-y-2 font-medium">
            <Link to="/pricing" className="hover:text-indigo-700">Pricing</Link>
            <Link to="/privacy" className="hover:text-indigo-700">Privacy</Link>
            <Link to="/terms" className="hover:text-indigo-700">Terms</Link>
            <Link to="/security" className="hover:text-indigo-700">Security</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
