import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';
import AccountStatusScreen, { type SuspensionInfo } from '@/components/AccountStatusScreen';

interface LiveBanner {
  id: number;
  kind: 'warning' | 'restored' | 'info';
  title: string;
  body: string;
}

export default function RealtimeAccountMonitor() {
  const { token, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [suspension, setSuspension] = useState<SuspensionInfo | null>(null);
  const [banner, setBanner] = useState<LiveBanner | null>(null);

  const allowAppealRoute =
    location.pathname.startsWith('/support') || location.pathname.startsWith('/notifications');

  // Check initial account status on mount/token change.
  useEffect(() => {
    if (!token) {
      setSuspension(null);
      setBanner(null);
      return;
    }

    let active = true;
    fetch(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const payload = await res.json().catch(() => null);
        if (!active || !payload) return;

        if (res.status === 403 && payload?.detail?.code === 'account_suspended') {
          const d = payload.detail;
          setSuspension({
            account_status: d.account_status === 'permanent' ? 'permanent' : 'temporary',
            message: d.message,
            reason: d.reason || 'Security policy violation',
            started_at: d.started_at || null,
            ends_at: d.ends_at || null,
            appeal_note: d.appeal_note || 'If you believe this decision is an error, submit an appeal via Support.',
          });
          return;
        }
        if (!res.ok) return;

        const u = payload.user ?? payload;
        const bannedUntil = u.banned_until ? new Date(u.banned_until) : null;
        const isSuspended =
          (bannedUntil && bannedUntil.getTime() > Date.now()) || u.is_active === false;
        if (isSuspended) {
          const isPermanent =
            (bannedUntil && bannedUntil.getFullYear() >= 9999) ||
            (u.is_active === false && !bannedUntil);
          setSuspension({
            account_status: isPermanent ? 'permanent' : 'temporary',
            reason: u.ban_reason || 'Security policy violation',
            ends_at: isPermanent || !bannedUntil ? null : bannedUntil.toISOString(),
            appeal_note: 'If you believe this decision is an error, submit an appeal via Support.',
          });
        } else {
          setSuspension(null);
        }
      })
      .catch(() => {
        // Ignore transient network errors on initial check.
      });

    return () => {
      active = false;
    };
  }, [token]);

  // Connect to SSE stream for instant warnings, suspensions, restorations, and notices.
  useEffect(() => {
    if (!token) return;
    const streamUrl = `${API_BASE_URL}/product/stream?token=${encodeURIComponent(token)}`;
    const source = new EventSource(streamUrl);

    source.addEventListener('account_status', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data);
        window.dispatchEvent(new Event('notifications-updated'));
        window.dispatchEvent(new CustomEvent('account-status-updated', { detail: data }));

        if (data.action === 'banned') {
          setSuspension({
            account_status: data.account_status === 'permanent' ? 'permanent' : 'temporary',
            reason: data.reason || 'Security policy violation',
            started_at: data.started_at || new Date().toISOString(),
            ends_at: data.ends_at || null,
            appeal_note: 'If you believe this decision is an error, submit an appeal via Support.',
          });
        } else if (data.action === 'restored') {
          setSuspension(null);
          setBanner({
            id: Date.now(),
            kind: 'restored',
            title: 'Account restored',
            body: data.reason || 'Your account has been restored and is active again.',
          });
        } else if (data.action === 'warning') {
          // Warnings are delivered to Notifications with an Acknowledge action rather than a dismissible popup.
        }
      } catch {
        // Ignore malformed SSE payload.
      }
    });

    source.addEventListener('notification', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data);
        window.dispatchEvent(new Event('notifications-updated'));
        if (data.kind === 'restored' || data.kind === 'info') {
          setBanner({
            id: Date.now(),
            kind: data.kind,
            title: data.title || 'New notification',
            body: data.body || '',
          });
        }
      } catch {
        // Ignore malformed SSE payload.
      }
    });

    return () => {
      source.close();
    };
  }, [token]);

  if (suspension && !allowAppealRoute) {
    return (
      <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#fbfaf8]">
        <AccountStatusScreen
          info={suspension}
          onAppeal={() => navigate('/support')}
          onBack={() => {
            logout();
            navigate('/login', { replace: true });
          }}
        />
      </div>
    );
  }

  if (suspension && allowAppealRoute) {
    return (
      <div className="fixed bottom-4 right-4 z-[95] max-w-sm rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-950 shadow-lg">
        <p className="font-semibold">
          {suspension.account_status === 'permanent' ? 'Account Permanently Suspended' : 'Account Temporarily Suspended'}
        </p>
        <p className="mt-0.5 text-red-900/90">
          You can submit or track a support ticket here to appeal this decision.
        </p>
      </div>
    );
  }

  if (!banner) return null;

  const tone =
    banner.kind === 'warning'
      ? 'border-amber-300 bg-amber-50 text-amber-950'
      : banner.kind === 'restored'
      ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
      : 'border-teal-300 bg-teal-50 text-teal-950';

  const Icon =
    banner.kind === 'warning'
      ? AlertTriangle
      : banner.kind === 'restored'
      ? CheckCircle2
      : Info;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[95] max-w-md px-3 sm:px-0">
      <div
        role="status"
        className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-xl ${tone}`}
      >
        <Icon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{banner.title}</p>
          {banner.body && <p className="mt-1 text-xs leading-5 opacity-90">{banner.body}</p>}
        </div>
        <button
          type="button"
          onClick={() => setBanner(null)}
          className="rounded-lg p-1 opacity-60 transition hover:opacity-100"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
