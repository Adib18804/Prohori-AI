import { Plus, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react';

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
}

export default function ConversationList({
  conversations,
  activeId,
  onSelect,
  onNewChat,
}: ConversationListProps) {
  return (
    <div className="flex h-full flex-col border-r border-indigo-950/30 bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-white">
      {/* Header */}
      <div className="border-b border-white/10 p-4">
        <div className="mb-4 flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-200">
          <ShieldCheck className="h-4 w-4 text-cyan-300" /> Secure workspace
        </div>
        <button
          onClick={onNewChat}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:brightness-110"
        >
          <Plus className="w-5 h-5" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Conversations */}
      <div className="flex-1 overflow-y-auto">
        <div className="flex items-center justify-between px-4 pb-2 pt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-200/80">
          <span>Recent chats</span><Sparkles className="h-3.5 w-3.5 text-cyan-300" />
        </div>
        {conversations.length === 0 ? (
          <div className="mx-3 mt-2 rounded-xl border border-white/10 bg-white/5 p-5 text-center">
            <MessageSquare className="mx-auto mb-3 h-8 w-8 text-indigo-200/70" />
            <p className="text-sm text-indigo-100">No conversations yet</p>
            <p className="mt-1 text-xs leading-5 text-indigo-200/60">Start a secure chat to see it here.</p>
          </div>
        ) : (
          <div className="space-y-1 px-2 pb-3">
            {conversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => onSelect(conv.id)}
                className={`relative w-full rounded-xl border p-3 text-left transition-colors ${
                  activeId === conv.id
                    ? 'border-cyan-300/30 bg-indigo-500/25 shadow-inner shadow-indigo-950/20'
                    : 'border-transparent hover:bg-white/5'
                }`}
              >
                <div className="flex items-start justify-between mb-1">
                  <h3 className="flex-1 truncate text-sm font-medium text-white">
                    {conv.name}
                  </h3>
                  {conv.unread && conv.unread > 0 && (
                    <span className="ml-2 px-2 py-0.5 bg-[#7C3AED] text-white text-xs font-medium rounded-full">
                      {conv.unread}
                    </span>
                  )}
                </div>
                {conv.lastMessage && (
                    <p className="truncate text-xs text-indigo-100/70">
                    {conv.lastMessage}
                  </p>
                )}
                {conv.timestamp && (
                  <p className="mt-1 text-[11px] text-indigo-200/55">
                    {conv.timestamp}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
