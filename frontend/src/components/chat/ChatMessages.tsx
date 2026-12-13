import { useEffect, useRef } from 'react';
import { Bot, User as UserIcon, LockKeyhole, ScanSearch, Sparkles } from 'lucide-react';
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
    <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#fbfaf8] px-4 py-6 sm:px-8 sm:py-8">
      {messages.length === 0 && !isTyping && (
        <div className="mx-auto flex h-full min-h-80 max-w-3xl items-center justify-center py-8">
          <div className="w-full px-3 py-8 text-center sm:px-10">
            <div className="relative mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-md shadow-teal-900/15">
              <Bot className="h-7 w-7" />
              <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#fbfaf8] bg-emerald-500"><LockKeyhole className="h-3 w-3 text-white" /></span>
            </div>
            <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-teal-800"><Sparkles className="h-3 w-3" /> Prohori AI · Secure chat</p>
            <h2 className="mb-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">What would you like to check?</h2>
            <p className="mx-auto max-w-md text-sm leading-6 text-slate-600">
              Your prompt is screened for injection, jailbreak, and sensitive-data risks before it reaches the configured AI model.
            </p>
            <div className="mx-auto mt-7 grid max-w-2xl gap-2 text-left sm:grid-cols-3">
              {[
                { icon: ScanSearch, title: 'Screen', description: 'Triage each prompt' },
                { icon: LockKeyhole, title: 'Protect', description: 'Catch risky requests' },
                { icon: Sparkles, title: 'Explain', description: 'See the verdict' },
              ].map(({ icon: Icon, title, description }) => (
                <div key={title} className="rounded-xl border border-stone-200 bg-white/80 p-3.5">
                  <Icon className="mb-2 h-4 w-4 text-teal-700" />
                  <p className="text-xs font-semibold text-slate-800">{title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">{description}</p>
                </div>
              ))}
            </div>
          </div>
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
                : 'border-l-2 border-teal-200 bg-transparent text-slate-800'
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
