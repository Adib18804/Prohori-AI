import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number }>({
    top: 64,
    left: 16,
  });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popoverWidth = Math.min(320, window.innerWidth - 24);
    const margin = 10;

    if (placement === 'up') {
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - popoverWidth - 12));
      setCoords({ bottom: window.innerHeight - rect.top + margin, left });
    } else if (placement === 'right') {
      const left = Math.min(rect.right + margin, window.innerWidth - popoverWidth - 12);
      setCoords({ bottom: Math.max(12, window.innerHeight - rect.bottom), left: Math.max(12, left) });
    } else {
      const left = Math.max(12, Math.min(rect.right - popoverWidth, window.innerWidth - popoverWidth - 12));
      setCoords({ top: rect.bottom + margin, left });
    }
  }, [placement]);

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
    updatePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open, updatePosition]);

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

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) {
              updatePosition();
              void refresh();
            }
            return next;
          });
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

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Notifications"
            style={{
              position: 'fixed',
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              left: `${coords.left}px`,
              width: 'min(320px, calc(100vw - 24px))',
            }}
            className="z-[9999] rounded-2xl border border-stone-200 bg-white shadow-2xl"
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
          </div>,
          document.body,
        )}
    </div>
  );
}
