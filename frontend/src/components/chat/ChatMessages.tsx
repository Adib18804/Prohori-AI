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
    <div className="relative min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50/90 via-[#f8f9ff] to-cyan-50/40 p-3 sm:space-y-6 sm:p-5">
      {messages.length === 0 && !isTyping && (
        <div className="flex h-full min-h-80 items-center justify-center py-8">
          <div className="w-full max-w-xl rounded-3xl border border-white/80 bg-white/75 p-6 text-center shadow-xl shadow-indigo-900/[0.06] backdrop-blur sm:p-10">
            <div className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 text-white shadow-lg shadow-indigo-500/20">
              <Bot className="h-8 w-8" />
              <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500"><LockKeyhole className="h-3 w-3 text-white" /></span>
            </div>
            <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-700"><Sparkles className="h-3 w-3" /> AI security gateway</p>
            <h2 className="mb-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">A safer space to use AI</h2>
            <p className="mx-auto max-w-md text-sm leading-6 text-slate-600">
              Send a prompt to check it for injection, jailbreak, and sensitive-data risks before it reaches your AI model.
            </p>
            <div className="mt-7 grid gap-2 text-left sm:grid-cols-3">
              {[
                { icon: ScanSearch, title: 'Screen', description: 'Triage each prompt' },
                { icon: LockKeyhole, title: 'Protect', description: 'Catch risky requests' },
                { icon: Sparkles, title: 'Explain', description: 'See the verdict' },
              ].map(({ icon: Icon, title, description }) => (
                <div key={title} className="rounded-xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50/70 p-3">
                  <Icon className="mb-2 h-4 w-4 text-indigo-600" />
                  <p className="text-xs font-semibold text-slate-800">{title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {messages.map((message) => (
        <div
          key={message.id}
          className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          {message.role === 'assistant' && (
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#D946EF] flex items-center justify-center flex-shrink-0">
              <Bot className="w-5 h-5 text-white" />
            </div>
          )}

          <div
            className={`max-w-[85%] rounded-2xl px-3 py-3 sm:max-w-[70%] sm:px-4 ${
              message.role === 'user'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#D946EF] text-white'
                : 'border border-indigo-100 bg-white/90 text-slate-800 shadow-sm shadow-indigo-950/[0.04]'
            }`}
          >
            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
              {message.content}
            </p>
            {message.timestamp && (
              <p
                className={`text-xs mt-2 ${
                  message.role === 'user' ? 'text-white/70' : 'text-[#8B8B9E]'
                }`}
              >
                {message.timestamp}
              </p>
            )}
          </div>

          {message.role === 'user' && (
            <div className="w-8 h-8 rounded-full bg-[#1A1A24] border border-[#2A2A38] flex items-center justify-center flex-shrink-0">
              <UserIcon className="w-5 h-5 text-[#8B8B9E]" />
            </div>
          )}
        </div>
      ))}

      {isTyping && (
        <div className="flex gap-3 justify-start">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#D946EF] flex items-center justify-center flex-shrink-0">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <DebateLoading />
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}
