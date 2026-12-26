import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Crown, ShieldCheck } from 'lucide-react';

export interface UserHoverCardProps {
  username: string;
  email?: string | null;
  role?: string | null;
  status?: 'active' | 'inactive' | 'suspended' | 'permanent' | 'temporary' | string;
  subtitle?: string | null;
  meta?: Array<{ label: string; value: string }>;
  warningsCount?: number;
  isOwner?: boolean;
  hint?: string;
  children: ReactNode;
  className?: string;
}

function formatRoleLabel(role?: string | null): string {
  if (!role) return 'User';
  return role
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function roleBadgeClass(role?: string | null): string {
  const r = (role || '').toLowerCase();
  if (r === 'super_admin') return 'bg-slate-900 text-white';
  if (r === 'prohori_admin' || r === 'admin') return 'bg-teal-50 text-teal-800 border border-teal-200';
  if (r === 'client_admin' || r === 'company_admin') return 'bg-emerald-50 text-emerald-800 border border-emerald-200';
  return 'bg-stone-100 text-slate-700 border border-stone-200';
}

function statusMeta(status?: string): { label: string; dot: string; text: string } {
  const s = (status || 'active').toLowerCase();
  if (s === 'suspended' || s === 'permanent' || s === 'banned') {
    return { label: 'Suspended', dot: 'bg-rose-500', text: 'text-rose-700' };
  }
  if (s === 'temporary') {
    return { label: 'Temp Suspended', dot: 'bg-orange-500', text: 'text-orange-700' };
  }
  if (s === 'inactive') {
    return { label: 'Inactive', dot: 'bg-slate-400', text: 'text-slate-600' };
  }
  return { label: 'Active', dot: 'bg-emerald-500', text: 'text-emerald-700' };
}

export default function UserHoverCard({
  username,
  email,
  role,
  status = 'active',
  subtitle,
  meta,
  warningsCount,
  isOwner,
  hint,
  children,
  className = '',
}: UserHoverCardProps) {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placeBelow: boolean }>({
    top: 0,
    left: 0,
    placeBelow: false,
  });

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cardWidth = 280;
    const estimatedHeight = 170;
    const placeBelow = rect.top < estimatedHeight + 16;
    const rawLeft = rect.left;
    const clampedLeft = Math.max(12, Math.min(rawLeft, window.innerWidth - cardWidth - 12));
    const top = placeBelow ? rect.bottom + 8 : rect.top - 8;
    setCoords({ top, left: clampedLeft, placeBelow });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  const st = statusMeta(status);
  const initials = (username || email || '?').slice(0, 2).toUpperCase();

  return (
    <span
      ref={triggerRef}
      onMouseEnter={() => {
        updatePosition();
        setOpen(true);
      }}
      onMouseLeave={() => setOpen(false)}
      className={`inline-flex max-w-full items-center ${className}`}
    >
      {children}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform: coords.placeBelow ? 'translateY(0)' : 'translateY(-100%)',
              width: 280,
              zIndex: 9999,
            }}
            className="pointer-events-none rounded-2xl border border-stone-200 bg-white p-3.5 text-left shadow-xl ring-1 ring-slate-900/5"
          >
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-xs font-bold text-white">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-xs font-bold text-slate-900">{username}</p>
                  {isOwner && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800">
                      <Crown className="h-2.5 w-2.5" /> Owner
                    </span>
                  )}
                </div>
                {email && <p className="truncate text-[11px] text-slate-500">{email}</p>}
                {subtitle && <p className="mt-0.5 truncate text-[11px] text-slate-500">{subtitle}</p>}
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${roleBadgeClass(
                  role
                )}`}
              >
                <ShieldCheck className="h-3 w-3" />
                {formatRoleLabel(role)}
              </span>

              <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${st.text}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                {st.label}
              </span>
            </div>

            {((meta && meta.length > 0) || (typeof warningsCount === 'number' && warningsCount > 0)) && (
              <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-[#fbfaf8] p-2">
                {meta?.map((item) => (
                  <div key={item.label} className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                      {item.label}
                    </p>
                    <p className="truncate text-[11px] font-semibold text-slate-800">{item.value}</p>
                  </div>
                ))}
                {typeof warningsCount === 'number' && warningsCount > 0 && (
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                      Warnings
                    </p>
                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                      <AlertTriangle className="h-3 w-3" /> {warningsCount} / 3
                    </p>
                  </div>
                )}
              </div>
            )}

            {hint && (
              <p className="mt-2 border-t border-stone-100 pt-1.5 text-[10px] font-semibold text-teal-700">
                {hint}
              </p>
            )}
          </div>,
          document.body
        )}
    </span>
  );
}
