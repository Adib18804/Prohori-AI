import { useState, KeyboardEvent } from 'react';
import { Send, Loader2, LockKeyhole } from 'lucide-react';

interface ChatInputProps {
  onSend: (message: string) => void;
  onDraftChange?: (draft: string) => void;
  disabled?: boolean;
  isLoading?: boolean;
  placeholder?: string;
}

export default function ChatInput({
  onSend,
  onDraftChange,
  disabled = false,
  isLoading = false,
  placeholder = 'Type a message...',
}: ChatInputProps) {
  const [message, setMessage] = useState('');

  const handleSend = () => {
    if (message.trim() && !disabled && !isLoading) {
      onSend(message.trim());
      setMessage('');
      onDraftChange?.('');
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="chat-composer sticky bottom-0 z-20 shrink-0 border-t border-stone-200 bg-[#f3f2ee]/95 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur sm:px-6 sm:pt-4 sm:pb-4">
      <div className="mx-auto flex w-full max-w-3xl items-end gap-2 sm:gap-3">
        <textarea
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            onDraftChange?.(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled || isLoading}
          rows={1}
          className="min-w-0 flex-1 resize-none rounded-2xl border border-stone-300 bg-white px-4 py-3 text-slate-900 shadow-sm placeholder:text-slate-500 transition-all focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:opacity-70 sm:px-5"
          style={{ minHeight: '48px', maxHeight: '200px' }}
          onInput={(e) => {
            const target = e.target as HTMLTextAreaElement;
            target.style.height = '48px';
            target.style.height = target.scrollHeight + 'px';
          }}
        />
        <button
          onClick={handleSend}
          disabled={!message.trim() || disabled || isLoading}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
          aria-label="Send message"
        >
          {isLoading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Send className="w-5 h-5" />
          )}
        </button>
      </div>
      <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[10px] text-slate-500 sm:text-xs">
        <LockKeyhole className="h-3 w-3" />
        Prohori screens each message before it reaches your AI model
      </p>
    </div>
  );
}
