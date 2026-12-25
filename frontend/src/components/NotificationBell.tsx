import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, Check, ExternalLink } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';
import { cn } from '@/lib/utils';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  kind: 'info' | 'warning' | 'temporary' | 'permanent' | 'restored';
  read: boolean;
  created_at: string;
}

interface NotificationBellProps {
  placement?: 'down' | 'up' | 'right';
}

export default function NotificationBell({ placement = 'down' }: NotificationBellProps) {
  const { token } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    if (!token) {
      setItems([]);
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/product/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return;
      const data: NotificationItem[] = await response.json();
      setItems(Array.isArray(data) ? data : []);
    } catch {
      /* Keep last state while offline. */
    }
  }, [token]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 30000);
    window.addEventListener('notifications-updated', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('notifications-updated', refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  const acknowledge = async (id: string) => {
    if (!token) return;
    setBusyId(id);
    try {
      const res = await fetch(`${API_BASE_URL}/product/notifications/${id}/read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        window.dispatchEvent(new Event('notifications-updated'));
      }
    } finally {
      setBusyId(null);
    }
  };

  const unreadItems = items.filter((i) => !i.read);
  const unread = unreadItems.length;
  const hasUnreadWarning = unreadItems.some((i) => i.kind === 'warning');

  const popoverPosition =
    placement === 'up'
      ? 'bottom-full left-0 mb-2'
      : placement === 'right'
      ? 'bottom-0 left-full ml-2'
      : 'top-full right-0 mt-2';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) void refresh();
        }}
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        className={cn(
          'relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600',
          open && 'bg-white text-slate-900 shadow-xs',
        )}
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span
            className={cn(
              'absolute -right-0.5 -top-0.5 min-w-4 rounded-full px-1 text-center text-[9px] font-bold leading-4 text-white',
              hasUnreadWarning ? 'bg-amber-600' : 'bg-teal-700',
            )}
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className={cn(
            'fixed left-3 right-3 z-[80] w-auto rounded-2xl border border-stone-200 bg-white shadow-xl sm:absolute sm:left-auto sm:right-auto sm:w-80',
            popoverPosition,
          )}
        >
          <div className="flex items-center justify-between border-b border-stone-100 px-3.5 py-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Notifications {unread > 0 ? `(${unread})` : ''}
            </span>
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              View all <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <div className="max-h-72 divide-y divide-stone-100 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-500">
                No notifications yet.
              </p>
            ) : (
              items.slice(0, 8).map((n) => {
                const isWarning = n.kind === 'warning';
                return (
                  <div
                    key={n.id}
                    className={cn(
                      'px-3.5 py-2.5 text-xs transition-colors',
                      !n.read && isWarning
                        ? 'bg-amber-50/80'
                        : !n.read
                        ? 'bg-teal-50/40'
                        : 'bg-white',
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {isWarning && (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">{n.title}</p>
                        {n.body && (
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-slate-600">
                            {n.body}
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400">
                            {new Date(n.created_at).toLocaleDateString()}
                          </span>
                          {!n.read && (
                            <button
                              type="button"
                              disabled={busyId === n.id}
                              onClick={() => void acknowledge(n.id)}
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition disabled:opacity-50',
                                isWarning
                                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                                  : 'bg-teal-50 text-teal-700 hover:bg-teal-100',
                              )}
                            >
                              <Check className="h-3 w-3" />
                              {isWarning ? 'Acknowledge' : 'Mark read'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
