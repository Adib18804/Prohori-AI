import { ChevronUp, MessagesSquare, Plus, Shield, MoreHorizontal } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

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
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onProfileClick: () => void;
}

export default function ConversationList({ conversations, activeId, onSelect, onNewChat, onProfileClick }: ConversationListProps) {
  const { user } = useAuth();
  const displayName = user?.username || 'Account';
  const roleName = user?.role?.replace('_', ' ') || 'Member';

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-r border-stone-200 bg-[#f1f0ec] text-slate-900">
      <div className="flex h-[4.5rem] shrink-0 items-center justify-between border-b border-stone-200 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-700 text-white shadow-sm"><Shield className="h-5 w-5" /></span>
          <span className="min-w-0"><span className="block truncate text-[15px] font-bold tracking-tight text-slate-950">Prohori AI</span><span className="block text-xs text-slate-500">Security workspace</span></span>
        </div>
        <span className="ml-2 hidden h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 sm:grid" aria-hidden="true"><MessagesSquare className="h-4 w-4" /></span>
      </div>

      <div className="shrink-0 space-y-2 border-b border-stone-200 px-3 py-3">
        <button type="button" onClick={onNewChat} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-teal-800 transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-teal-700 text-white"><Plus className="h-4 w-4" /></span>New chat
        </button>
        <div aria-current="page" className="flex min-h-11 items-center gap-3 rounded-xl bg-[#e5e4df] px-3 text-sm font-semibold text-slate-900">
          <MessagesSquare className="h-4 w-4 text-slate-700" /> Chats
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-4">
        <div className="mb-2 flex items-center justify-between px-3">
          <h2 className="text-xs font-semibold text-slate-500">Recents</h2>
          <span className="text-[11px] text-slate-400">{conversations.length || ''}</span>
        </div>
        {conversations.length === 0 ? (
          <div className="px-3 py-4 text-sm text-slate-500">Your conversations will appear here.</div>
        ) : (
          <div className="space-y-1">
            {conversations.map((conv) => (
              <button key={conv.id} type="button" onClick={() => onSelect(conv.id)} aria-current={activeId === conv.id ? 'true' : undefined} className={`group w-full rounded-xl px-3 py-2.5 text-left transition-colors ${activeId === conv.id ? 'bg-white shadow-sm ring-1 ring-stone-200' : 'hover:bg-white/70'}`}>
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{conv.name}</span>
                  <MoreHorizontal className="h-4 w-4 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
                {conv.lastMessage && <p className="mt-1 truncate text-xs text-slate-500">{conv.lastMessage}</p>}
                {conv.timestamp && <p className="mt-1 text-[11px] text-slate-400">{conv.timestamp}</p>}
              </button>
            ))}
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
