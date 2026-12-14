import { Menu, MoreVertical, Sidebar, ShieldCheck, Circle } from 'lucide-react';

interface ChatHeaderProps {
  conversationName?: string;
  onMenuClick: () => void;
  onToggleDebate?: () => void;
  onToggleMobileDebate?: () => void;
  showDebatePanel?: boolean;
}

export default function ChatHeader({
  conversationName = 'New Conversation',
  onMenuClick,
  onToggleDebate,
  onToggleMobileDebate,
  showDebatePanel = false,
}: ChatHeaderProps) {
  return (
    <header className="chat-workspace-header sticky top-0 z-20 flex h-[4.5rem] shrink-0 items-center justify-between border-b border-stone-200 bg-[#fbfaf8]/95 px-3 backdrop-blur sm:px-6">
      {/* Left */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-stone-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="max-w-[40vw] truncate text-sm font-semibold tracking-tight text-slate-900 sm:max-w-none sm:text-base">{conversationName}</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 sm:text-xs"><ShieldCheck className="h-3.5 w-3.5 text-teal-700" /> Protected by Prohori AI</p>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-[11px] font-medium text-teal-800 sm:flex"><Circle className="h-2 w-2 fill-teal-600 text-teal-600" /> Protection on</span>
        {onToggleMobileDebate && <button type="button" onClick={onToggleMobileDebate} className="flex h-11 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-stone-100 xl:hidden" aria-label="Open security analysis"><Sidebar className="h-4 w-4" /><span>Analysis</span></button>}
        {onToggleDebate && (
          <button
            onClick={onToggleDebate}
            className={`hidden min-h-11 xl:flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-all ${
              showDebatePanel
                ? 'border border-teal-200 bg-teal-50 text-teal-800'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Sidebar className="w-4 h-4" />
            <span>Debate Panel</span>
          </button>
        )}
        <button
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-stone-100"
          aria-label="More options"
        >
          <MoreVertical className="w-5 h-5 text-[#8B8B9E]" />
        </button>
      </div>
    </header>
  );
}
