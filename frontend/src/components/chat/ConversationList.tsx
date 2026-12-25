import { ChevronUp, MessagesSquare, Plus, MoreHorizontal, Sparkles, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { ProhoriBrand, ProhoriMark } from '@/components/brand/ProhoriBrand';

interface Conversation {
  id: string;
  name: string;
  lastMessage?: string;
  timestamp?: string;
  unread?: number;
}

interface ConversationListProps {
  conversations: Conversation[];
  activeId?: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onProfileClick: () => void;
}

export default function ConversationList({
  conversations,
  activeId,
  collapsed = false,
  onToggleCollapse,
  onSelect,
  onNewChat,
  onProfileClick,
}: ConversationListProps) {
  const { user } = useAuth();
  const displayName = user?.username || 'Account';
  const roleName = user?.role?.replace('_', ' ') || 'Member';

  if (collapsed) {
    return (
      <aside className="chat-history-pane hidden h-full min-h-0 w-full flex-col items-center border-r border-stone-200 bg-[#f1f0ec] py-3 text-slate-900 lg:flex">
        <div className="flex h-12 w-full items-center justify-center">
          <ProhoriMark size="md" />
        </div>

        <div className="mt-2 flex flex-col items-center gap-2 border-b border-stone-200 pb-3">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar (Ctrl+B)"
              aria-label="Expand sidebar"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onNewChat}
            title="New chat"
            aria-label="New chat"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Recent chats"
            aria-label="Show recent chats"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e5e4df] text-slate-700 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <MessagesSquare className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-auto pt-2">
          <button
            type="button"
            onClick={onProfileClick}
            title={`${displayName} · Open navigation`}
            aria-label="Open profile and navigation"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white shadow-sm transition hover:ring-2 hover:ring-teal-600 hover:ring-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            {displayName.slice(0, 2).toUpperCase()}
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="chat-history-pane flex h-full min-h-0 w-full flex-col border-r border-stone-200 bg-[#f1f0ec] text-slate-900">
      <div className="flex h-[4.5rem] shrink-0 items-center justify-between border-b border-stone-200 px-4">
        <ProhoriBrand size="md" subtitle="Security workspace" />
        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar (Ctrl+B)"
            aria-label="Collapse sidebar"
            className="ml-2 hidden h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 lg:grid"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        ) : (
          <span className="ml-2 hidden h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 sm:grid" aria-hidden="true"><MessagesSquare className="h-4 w-4" /></span>
        )}
      </div>

      <div className="shrink-0 space-y-2 border-b border-stone-200 px-3 py-3">
        <button type="button" onClick={onNewChat} className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-teal-700 px-3 text-left text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2">
          <Plus className="h-4 w-4" />New chat
        </button>
        <div aria-current="page" className="flex min-h-11 items-center gap-3 rounded-xl bg-[#e5e4df] px-3 text-sm font-semibold text-slate-900">
          <MessagesSquare className="h-4 w-4 text-slate-700" /> Chats
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-4">
        <div className="mb-2 flex items-center justify-between px-3">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Recent chats</h2>
          <span className="flex items-center gap-1 text-[11px] text-slate-400"><Sparkles className="h-3 w-3" />{conversations.length || ''}</span>
        </div>
        {conversations.length === 0 ? (
          <div className="px-3 py-4 text-sm text-slate-500">Your conversations will appear here.</div>
        ) : (
          <div className="space-y-4">
            {(() => {
              const now = new Date();
              const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
              const startOfYesterday = startOfToday - 86400000;
              const startOf7Days = startOfToday - 7 * 86400000;
              const groups: Record<string, typeof conversations> = {
                Today: [],
                Yesterday: [],
                'Previous 7 Days': [],
                Older: [],
              };
              for (const conv of conversations) {
                const parsed = conv.timestamp ? Date.parse(conv.timestamp) : NaN;
                const ts = Number.isNaN(parsed) ? Date.now() : parsed;
                if (ts >= startOfToday) groups.Today.push(conv);
                else if (ts >= startOfYesterday) groups.Yesterday.push(conv);
                else if (ts >= startOf7Days) groups['Previous 7 Days'].push(conv);
                else groups.Older.push(conv);
              }
              return Object.entries(groups)
                .filter(([, items]) => items.length > 0)
                .map(([label, items]) => (
                  <div key={label}>
                    <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                    <div className="space-y-1">
                      {items.map((conv) => (
                        <button key={conv.id} type="button" onClick={() => onSelect(conv.id)} aria-current={activeId === conv.id ? 'true' : undefined} className={`group w-full rounded-2xl border px-3 py-3 text-left transition-all duration-200 ${activeId === conv.id ? 'border-stone-200 bg-white shadow-sm' : 'border-transparent hover:border-stone-200 hover:bg-white/70'}`}>
                          <div className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{conv.name}</span>
                            <MoreHorizontal className="h-4 w-4 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
                          </div>
                          {conv.lastMessage && <p className="mt-1 truncate text-xs text-slate-500">{conv.lastMessage}</p>}
                          {conv.timestamp && <p className="mt-1 text-[11px] text-slate-400">{conv.timestamp}</p>}
                        </button>
                      ))}
                    </div>
                  </div>
                ));
            })()}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-stone-200 p-2">
        <button type="button" onClick={onProfileClick} aria-label="Open profile and navigation" className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2.5 text-left transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-700 text-xs font-bold text-white">{displayName.slice(0, 2).toUpperCase()}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-900">{displayName}</span><span className="block truncate text-xs capitalize text-slate-500">{roleName}</span></span>
          <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      </div>
    </aside>
  );
}
