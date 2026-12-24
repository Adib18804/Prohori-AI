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
        <div className="mx-auto flex h-full min-h-[260px] max-w-2xl flex-col items-center justify-center py-8 text-center">
          <div className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-sm">
            <Bot className="h-7 w-7" />
            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#fbfaf8] bg-emerald-500">
              <LockKeyhole className="h-2.5 w-2.5 text-white" />
            </span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            How can I help you today?
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
            Every prompt is screened for injection, jailbreak, and sensitive-data risks before reaching the model.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5">
              <ScanSearch className="h-3.5 w-3.5 text-teal-700" /> Prompt screening
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" /> Explainable verdict
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5">
              <Sparkles className="h-3.5 w-3.5 text-teal-700" /> Fast lane + debate
            </span>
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
