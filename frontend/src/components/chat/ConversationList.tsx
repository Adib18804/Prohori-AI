import { ChevronUp, MessagesSquare, Plus, MoreHorizontal, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { ProhoriBrand, ProhoriMark } from '@/components/brand/ProhoriBrand';
import NotificationBell from '@/components/NotificationBell';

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

        <div className="mt-auto flex flex-col items-center gap-2 pt-2">
          <NotificationBell placement="right" />
          <button
            type="button"
            onClick={onProfileClick}
            title={`${displayName} · Open navigation`}
            aria-label="Open profile and navigation"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white shadow-sm transition hover:ring-2 hover:ring-teal-600 hover:ring-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            {displayName.slice(0, 2).toUpperCase()}
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="chat-history-pane flex h-full min-h-0 w-full flex-col border-r border-stone-200/80 bg-[#f3f2ee] text-slate-900">
      <div className="flex h-14 shrink-0 items-center justify-between px-3.5">
        <ProhoriBrand size="sm" subtitle="Security workspace" />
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

      <div className="shrink-0 space-y-0.5 px-2.5 pb-2">
        <button
          type="button"
          onClick={onNewChat}
          className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <Plus className="h-4 w-4 text-teal-700" />
          <span>New chat</span>
        </button>
        <div
          aria-current="page"
          className="flex h-9 items-center gap-2.5 rounded-lg bg-stone-200/60 px-2.5 text-sm font-medium text-slate-900"
        >
          <MessagesSquare className="h-4 w-4 text-slate-600" />
          <span>Chats</span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-2">
        <div className="mb-1.5 flex items-center justify-between px-2.5">
          <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Recent</h2>
          <span className="text-[10px] text-slate-400">{conversations.length || ''}</span>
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
                        <button key={conv.id} type="button" onClick={() => onSelect(conv.id)} aria-current={activeId === conv.id ? 'true' : undefined} className={`group flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${activeId === conv.id ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-700 hover:bg-white/70 hover:text-slate-950'}`}>
                          <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{conv.name}</span>
                          <MoreHorizontal className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
                        </button>
                      ))}
                    </div>
                  </div>
                ));
            })()}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-stone-200/80 p-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={onProfileClick} aria-label="Open profile and navigation" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-700 text-[11px] font-bold text-white">{displayName.slice(0, 2).toUpperCase()}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-slate-900">{displayName}</span><span className="block truncate text-[11px] capitalize text-slate-500">{roleName}</span></span>
            <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>
          <NotificationBell placement="up" />
        </div>
      </div>
    </aside>
  );
}
