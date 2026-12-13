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
    <header className="flex h-[4.5rem] items-center justify-between border-b border-indigo-100 bg-white/80 px-3 shadow-sm shadow-indigo-950/[0.03] backdrop-blur sm:px-5">
      {/* Left */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-indigo-700 transition-colors hover:bg-indigo-50 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5 text-[#8B8B9E]" />
        </button>
        <div className="min-w-0">
          <h1 className="max-w-[40vw] truncate text-sm font-semibold tracking-tight text-slate-900 sm:max-w-none sm:text-base">{conversationName}</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 sm:text-xs"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Protected by Prohori AI</p>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 sm:flex"><Circle className="h-2 w-2 fill-emerald-500 text-emerald-500" /> Protection on</span>
        {onToggleMobileDebate && <button type="button" onClick={onToggleMobileDebate} className="flex h-11 items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 xl:hidden" aria-label="Open security analysis"><Sidebar className="h-4 w-4" /><span>Analysis</span></button>}
        {onToggleDebate && (
          <button
            onClick={onToggleDebate}
            className={`hidden min-h-11 xl:flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
              showDebatePanel
                ? 'border border-indigo-200 bg-indigo-50 text-indigo-700'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Sidebar className="w-4 h-4" />
            <span>Debate Panel</span>
          </button>
        )}
        <button
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100"
          aria-label="More options"
        >
          <MoreVertical className="w-5 h-5 text-[#8B8B9E]" />
        </button>
      </div>
    </header>
  );
}
