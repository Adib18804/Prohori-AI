import { useEffect, useRef } from 'react';
import { Bot, User as UserIcon, LockKeyhole, ScanSearch, ShieldCheck, Sparkles } from 'lucide-react';
import DebateLoading from './DebateLoading';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

interface ChatMessagesProps {
  messages: Message[];
  isTyping?: boolean;
}

export default function ChatMessages({ messages, isTyping = false }: ChatMessagesProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  return (
    <div className="workspace-chat-stream relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#fbfaf8] px-4 py-6 sm:px-8 sm:py-8">
      {messages.length === 0 && !isTyping && (
        <div className="mx-auto grid h-full min-h-96 max-w-5xl content-center gap-4 py-6 lg:grid-cols-[1.35fr_.85fr] lg:gap-5">
          <section className="relative overflow-hidden rounded-[1.75rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-9">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-teal-100/70 blur-3xl" />
            <div className="relative">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <p className="inline-flex items-center gap-2 rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-teal-800"><Sparkles className="h-3 w-3" /> Prohori AI · Secure workspace</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f2ee] px-3 py-1.5 text-xs font-medium text-slate-600"><span className="h-1.5 w-1.5 rounded-full bg-teal-600" /> Ready for a prompt</span>
              </div>
              <div className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-md shadow-teal-900/15">
                <Bot className="h-7 w-7" />
                <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500"><LockKeyhole className="h-3 w-3 text-white" /></span>
              </div>
              <h2 className="max-w-xl text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">A safer place to work with AI.</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
                Send a message below. Prohori checks it for prompt injection, jailbreak, and sensitive-data risks before the configured model receives it.
              </p>
              <div className="mt-8 grid gap-2 sm:grid-cols-3">
                {[
                  { icon: ScanSearch, title: 'Screen', description: 'Check each prompt' },
                  { icon: LockKeyhole, title: 'Protect', description: 'Stop risky requests' },
                  { icon: Sparkles, title: 'Explain', description: 'Show the verdict' },
                ].map(({ icon: Icon, title, description }, index) => (
                  <div key={title} className="rounded-2xl border border-stone-200 bg-[#fbfaf8] p-3.5">
                    <span className="mb-3 grid h-8 w-8 place-items-center rounded-xl bg-teal-50 text-teal-700"><Icon className="h-4 w-4" /></span>
                    <p className="text-xs font-semibold text-slate-900"><span className="mr-1.5 text-teal-700">0{index + 1}</span>{title}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{description}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-[1.75rem] border border-stone-200 bg-[#f3f2ee] p-5 sm:p-7" aria-label="How prompt protection works">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-800">Protection flow</p><h3 className="mt-2 text-lg font-semibold text-slate-900">Every prompt gets a decision</h3></div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-teal-100 bg-white text-teal-700"><ShieldCheck className="h-5 w-5" /></span>
            </div>
            <ol className="mt-7 space-y-0">
              {[
                { title: 'Prompt received', detail: 'Your message enters the security check.' },
                { title: 'Risk assessed', detail: 'Signals are checked and explained.' },
                { title: 'Verdict returned', detail: 'ALLOW, BLOCK, or REDACT guides what happens next.' },
              ].map((step, index) => (
                <li key={step.title} className="relative flex gap-3 pb-6 last:pb-0">
                  {index < 2 && <span aria-hidden="true" className="absolute left-[15px] top-8 h-[calc(100%-1rem)] w-px bg-stone-300" />}
                  <span className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-teal-200 bg-white text-xs font-bold text-teal-800">{index + 1}</span>
                  <span className="pt-0.5"><span className="block text-sm font-semibold text-slate-900">{step.title}</span><span className="mt-1 block text-xs leading-5 text-slate-600">{step.detail}</span></span>
                </li>
              ))}
            </ol>
            <div className="mt-7 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs leading-5 text-slate-600"><LockKeyhole className="mr-1.5 inline h-3.5 w-3.5 text-teal-700" />No prompt has been sent in this conversation yet.</div>
          </section>
        </div>
      )}

      {messages.length > 0 && <div className="mx-auto max-w-3xl space-y-7 pb-8">
      {messages.map((message) => (
        <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          {message.role === 'assistant' && (
            <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Bot className="h-4 w-4" />
            </div>
          )}

          <div
            className={`max-w-[85%] rounded-2xl px-3 py-3 sm:max-w-[70%] sm:px-4 ${
              message.role === 'user'
                ? 'rounded-2xl bg-[#e8e7e2] text-slate-900'
                : 'rounded-2xl border border-stone-200 border-l-2 border-l-teal-600 bg-white px-4 py-3 text-slate-800 shadow-sm'
            }`}
          >
            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
              {message.content}
            </p>
            {message.timestamp && (
              <p
                className={`mt-2 text-xs ${
                  message.role === 'user' ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {message.timestamp}
              </p>
            )}
          </div>

          {message.role === 'user' && (
            <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-slate-500">
              <UserIcon className="h-4 w-4" />
            </div>
          )}
        </div>
      ))}

      {isTyping && (
        <div className="mx-auto flex max-w-3xl gap-3">
          <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Bot className="h-4 w-4" />
          </div>
          <DebateLoading />
        </div>
      )}

      </div>}

      <div ref={endRef} />
    </div>
  );
}
