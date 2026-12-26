import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Eye,
  AlertTriangle,
  Ban,
  RotateCcw,
  X,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import DataTable from '@/components/admin/DataTable';
import UserDetailModal from '@/components/admin/UserDetailModal';
import UserHoverCard from '@/components/ui/UserHoverCard';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

interface User {
  id: string;
  email: string;
  username: string;
  role: string;
  plan_code: string;
  monthly_debate_count: number;
  free_uses_used?: number;
  created_at: string;
  last_login: string | null;
  is_active: boolean;
  warnings_count: number;
  banned_until: string | null;
  ban_reason: string | null;
  total_violations: number;
}

interface Toast {
  id: number;
  type: 'success' | 'error';
  message: string;
}

type ModalState = { open: boolean; user: User | null };

function isBanned(user: User): boolean {
  if (!user.banned_until) return false;
  return new Date(user.banned_until) > new Date();
}

function isPermanentBan(user: User): boolean {
  if (!user.banned_until) return false;
  return new Date(user.banned_until).getFullYear() >= 9999;
}

function banLabel(user: User): string {
  if (!isBanned(user)) return '';
  if (isPermanentBan(user)) return 'Permanent';
  return `Until ${new Date(user.banned_until!).toLocaleDateString()}`;
}

function ToastList({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed right-5 top-5 z-[9999] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            t.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {t.type === 'success' ? (
            <CheckCircle className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="ml-2 opacity-60 transition hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

interface ActionModalProps {
  state: ModalState;
  token: string;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  onRefresh: () => void;
}

function WarnModal({ state, token, onClose, onSuccess, onError, onRefresh }: ActionModalProps) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (state.open) setReason('');
  }, [state.open]);

  if (!state.open || !state.user) return null;

  const submit = async () => {
    if (!reason.trim()) {
      onError('Please enter a warning reason.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/users/${state.user!.id}/warn`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        onSuccess(`Warning #${data.warnings_count} sent to ${state.user!.username}.`);
        onRefresh();
        onClose();
      } else {
        const err = await res.json().catch(() => ({}));
        onError(typeof err.detail === 'string' ? err.detail : 'Failed to issue warning.');
      }
    } catch {
      onError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="warn-modal-title">
      <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-amber-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="warn-modal-title" className="text-base font-bold">Send warning</h2>
              <p className="text-xs text-slate-500">{state.user.email}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-stone-100" aria-label="Close modal">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-4 p-6">
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
            The user will receive an amber warning notification with this reason and can continue using their account.
          </p>
          <div>
            <label htmlFor="warn-reason" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Reason <span className="text-red-600">*</span>
            </label>
            <textarea
              id="warn-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this warning is being issued…"
              rows={3}
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="min-h-10 flex-1 rounded-xl border border-stone-300 px-4 text-sm font-medium text-slate-700 hover:bg-stone-50">
              Cancel
            </button>
            <button type="button" onClick={submit} disabled={loading} className="min-h-10 flex-1 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50">
              {loading ? 'Sending…' : 'Send warning'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BanModal({ state, token, onClose, onSuccess, onError, onRefresh }: ActionModalProps) {
  const [mode, setMode] = useState<'24h' | '72h' | '7d' | 'permanent'>('24h');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (state.open) {
      setMode('24h');
      setReason('');
    }
  }, [state.open]);

  if (!state.open || !state.user) return null;

  const durationMap: Record<typeof mode, { label: string; hours?: number; permanent?: boolean }> = {
    '24h': { label: '24 Hours', hours: 24 },
    '72h': { label: '72 Hours', hours: 72 },
    '7d': { label: '7 Days', hours: 168 },
    permanent: { label: 'Permanent', permanent: true },
  };

  const handleBan = async () => {
    if (!reason.trim()) {
      onError('Please provide a reason for the suspension.');
      return;
    }
    setLoading(true);
    try {
      const selected = durationMap[mode];
      const body: Record<string, unknown> = { reason: reason.trim() };
      if (selected.permanent) body.permanent = true;
      else body.duration_hours = selected.hours;

      const res = await fetch(`${API_BASE_URL}/admin/users/${state.user!.id}/ban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        onSuccess(
          selected.permanent
            ? `${state.user!.username} has been permanently suspended.`
            : `${state.user!.username} has been temporarily suspended (${selected.label}).`
        );
        onRefresh();
        onClose();
      } else {
        const err = await res.json().catch(() => ({}));
        onError(typeof err.detail === 'string' ? err.detail : 'Failed to suspend user.');
      }
    } catch {
      onError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const isPerm = mode === 'permanent';

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="ban-modal-title">
      <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-[1px]" onClick={onClose} />
      <div className={`relative w-full max-w-md overflow-hidden rounded-2xl border bg-white text-slate-900 shadow-2xl ${isPerm ? 'border-red-200' : 'border-orange-200'}`}>
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${isPerm ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
              <Ban className="h-5 w-5" />
            </div>
            <div>
              <h2 id="ban-modal-title" className="text-base font-bold">
                {isPerm ? 'Permanent suspension' : 'Temporary suspension'}
              </h2>
              <p className="text-xs text-slate-500">{state.user.email}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-stone-100" aria-label="Close modal">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Suspension duration
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(Object.entries(durationMap) as [typeof mode, { label: string }][]).map(([key, { label }]) => (
                <button
                  key={key}
                  type="button"
                  id={`ban-duration-${key}`}
                  onClick={() => setMode(key)}
                  className={`rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${
                    mode === key
                      ? key === 'permanent'
                        ? 'border-red-300 bg-red-50 text-red-900'
                        : 'border-orange-300 bg-orange-50 text-orange-900'
                      : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="ban-reason" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Reason <span className="text-red-600">*</span>
            </label>
            <textarea
              id="ban-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe the reason for this suspension…"
              rows={3}
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div
            className={`rounded-xl border p-3 text-xs leading-5 ${
              isPerm
                ? 'border-red-200 bg-red-50 text-red-950'
                : 'border-orange-200 bg-orange-50 text-orange-950'
            }`}
          >
            {isPerm
              ? 'This permanently suspends the account and notifies the user. They will see a red permanent suspension screen on sign-in.'
              : 'This temporarily pauses the account until the selected time ends. They will see an orange suspension screen with start and end dates.'}
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="min-h-10 flex-1 rounded-xl border border-stone-300 px-4 text-sm font-medium text-slate-700 hover:bg-stone-50">
              Cancel
            </button>
            <button
              type="button"
              id="confirm-ban-btn"
              onClick={handleBan}
              disabled={loading}
              className={`min-h-10 flex-1 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50 ${
                isPerm ? 'bg-red-600 hover:bg-red-700' : 'bg-orange-600 hover:bg-orange-700'
              }`}
            >
              {loading ? 'Suspending…' : isPerm ? 'Suspend permanently' : `Suspend (${durationMap[mode].label})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RestoreModal({ state, token, onClose, onSuccess, onError, onRefresh }: ActionModalProps) {
  const [reason, setReason] = useState('Account reviewed and restored by administrator.');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (state.open) setReason('Account reviewed and restored by administrator.');
  }, [state.open]);

  if (!state.open || !state.user) return null;

  const handleRestore = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/users/${state.user!.id}/unban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: reason.trim() || 'Account restored by administrator.' }),
      });
      if (res.ok) {
        onSuccess(`${state.user!.username} has been restored.`);
        onRefresh();
        onClose();
      } else {
        const err = await res.json().catch(() => ({}));
        onError(typeof err.detail === 'string' ? err.detail : 'Failed to restore account.');
      }
    } catch {
      onError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="restore-modal-title">
      <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-emerald-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <h2 id="restore-modal-title" className="text-base font-bold">Restore account</h2>
              <p className="text-xs text-slate-500">{state.user.email}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-stone-100" aria-label="Close modal">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-4 p-6">
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-950">
            This clears the suspension, reactivates the account, and sends a green restoration notification.
          </p>
          <div>
            <label htmlFor="restore-reason" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Note
            </label>
            <textarea
              id="restore-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="min-h-10 flex-1 rounded-xl border border-stone-300 px-4 text-sm font-medium text-slate-700 hover:bg-stone-50">
              Cancel
            </button>
            <button type="button" onClick={handleRestore} disabled={loading} className="min-h-10 flex-1 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
              {loading ? 'Restoring…' : 'Restore account'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UsersTab() {
  const { token, user: authUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [warnModal, setWarnModal] = useState<ModalState>({ open: false, user: null });
  const [banModal, setBanModal] = useState<ModalState>({ open: false, user: null });
  const [restoreModal, setRestoreModal] = useState<ModalState>({ open: false, user: null });
  const itemsPerPage = 20;

  const addToast = useCallback((type: Toast['type'], message: string) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const [pendingAdmins, setPendingAdmins] = useState<Array<{
    id: string;
    email: string;
    username: string;
    requested_role: string;
    created_at: string | null;
    organization: { id: string; name: string; domain: string | null; plan: string } | null;
  }>>([]);

  const fetchPendingAdmins = useCallback(async () => {
    if (!token || authUser?.role !== 'super_admin') return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/pending-admins`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPendingAdmins(data.pending_admins || []);
      }
    } catch {
      // ignore
    }
  }, [token, authUser?.role]);

  const handleApproval = async (userId: string, action: 'approve' | 'reject') => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/pending-admins/${userId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        addToast('success', action === 'approve' ? 'Client Admin approved' : 'Request rejected');
        void fetchPendingAdmins();
        void fetchUsers();
      } else {
        addToast('error', 'Failed to update approval status');
      }
    } catch {
      addToast('error', 'Failed to update approval status');
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/users/${userId}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ role: newRole }),
      });
      if (res.ok) {
        addToast('success', `Role updated to ${newRole.replace('_', ' ')}`);
        void fetchUsers();
      } else {
        const err = await res.json().catch(() => ({}));
        addToast('error', err.detail || 'Failed to update user role');
      }
    } catch {
      addToast('error', 'Network error');
    }
  };

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/admin/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setUsers(data.users || data || []);
      } else {
        addToast('error', 'Could not load users.');
      }
    } catch {
      addToast('error', 'Network error while loading users.');
    } finally {
      setLoading(false);
    }
  }, [token, addToast]);

  useEffect(() => {
    void fetchUsers();
    void fetchPendingAdmins();
  }, [fetchUsers, fetchPendingAdmins]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter, statusFilter]);

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.username.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && user.is_active) ||
      (statusFilter === 'inactive' && !user.is_active) ||
      (statusFilter === 'banned' && isBanned(user));
    return matchesSearch && matchesRole && matchesStatus;
  });

  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);

  const columns = [
    {
      key: 'user',
      header: 'User',
      render: (user: User) => {
        const userStatus = isBanned(user)
          ? isPermanentBan(user)
            ? 'permanent'
            : 'temporary'
          : user.is_active
          ? 'active'
          : 'inactive';
        return (
          <UserHoverCard
            username={user.username}
            email={user.email}
            role={user.role}
            status={userStatus}
            warningsCount={user.warnings_count}
            meta={[
              { label: 'Plan', value: (user.plan_code || 'free').toUpperCase() },
              {
                label: 'Last Login',
                value: user.last_login
                  ? new Date(user.last_login).toLocaleDateString()
                  : 'Never',
              },
              { label: 'Violations', value: String(user.total_violations || 0) },
              { label: 'Debates', value: String(user.monthly_debate_count || 0) },
            ]}
            hint="Click to open full profile & moderation history →"
          >
            <button
              type="button"
              onClick={() => setSelectedUser(user)}
              className="group flex items-center gap-3 text-left"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white shadow-2xs transition-transform duration-150 group-hover:scale-105">
                {user.username.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-900 transition-colors group-hover:text-teal-800">
                  {user.username}
                </div>
                <div className="truncate text-xs text-slate-500">{user.email}</div>
              </div>
            </button>
          </UserHoverCard>
        );
      },
      width: '24%',
    },
    {
      key: 'role',
      header: 'Role',
      render: (user: User) =>
        authUser?.role === 'super_admin' && user.role !== 'super_admin' ? (
          <select
            value={user.role}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => void handleRoleChange(user.id, e.target.value)}
            aria-label={`Change role for ${user.username}`}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-800 focus:border-teal-600 focus:outline-none"
          >
            <option value="user">User</option>
            <option value="client_admin">Client Admin</option>
            <option value="prohori_admin">Prohori Admin</option>
            <option value="admin">Admin</option>
          </select>
        ) : (
          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-800">
            {user.role.replace('_', ' ')}
          </span>
        ),
    },
    {
      key: 'plan',
      header: 'Plan',
      render: (user: User) => (
        <span className="text-sm font-medium capitalize text-slate-700">{user.plan_code || 'free'}</span>
      ),
    },
    {
      key: 'warnings',
      header: 'Warnings',
      render: (user: User) => (
        <div className="flex items-center gap-1.5 text-sm">
          {user.warnings_count > 0 && <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
          <span className={user.warnings_count > 0 ? 'font-semibold text-amber-800' : 'text-slate-500'}>
            {user.warnings_count}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (user: User) => {
        if (isBanned(user)) {
          const perm = isPermanentBan(user);
          return (
            <div className="flex flex-col gap-0.5">
              <span
                className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  perm
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : 'border-orange-200 bg-orange-50 text-orange-800'
                }`}
              >
                {perm ? 'Permanent' : 'Temporary'}
              </span>
              {!perm && <span className="text-[11px] text-slate-500">{banLabel(user)}</span>}
            </div>
          );
        }
        return (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              user.is_active
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-stone-200 bg-stone-100 text-slate-700'
            }`}
          >
            {user.is_active ? 'Active' : 'Inactive'}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (user: User) => (
        <div
          className="flex flex-wrap items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setSelectedUser(user)}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
            aria-label={`Inspect and manage ${user.username}`}
            title="Inspect & manage user"
          >
            <Eye className="h-3.5 w-3.5" /> Manage
          </button>
          <button
            type="button"
            id={`warn-btn-${user.id}`}
            onClick={() => setWarnModal({ open: true, user })}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
            aria-label={`Warn ${user.username}`}
          >
            <AlertTriangle className="h-3 w-3" /> Warn
          </button>
          <button
            type="button"
            id={`ban-btn-${user.id}`}
            onClick={() => setBanModal({ open: true, user })}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-900 transition hover:bg-red-100"
            aria-label={`Suspend ${user.username}`}
          >
            <Ban className="h-3 w-3" /> Suspend
          </button>
          {(isBanned(user) || !user.is_active) && (
            <button
              type="button"
              id={`restore-btn-${user.id}`}
              onClick={() => setRestoreModal({ open: true, user })}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100"
              aria-label={`Restore ${user.username}`}
            >
              <RotateCcw className="h-3 w-3" /> Restore
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <ToastList toasts={toasts} onDismiss={dismissToast} />
      <WarnModal
        state={warnModal}
        token={token || ''}
        onClose={() => setWarnModal({ open: false, user: null })}
        onSuccess={(msg) => addToast('success', msg)}
        onError={(msg) => addToast('error', msg)}
        onRefresh={fetchUsers}
      />
      <BanModal
        state={banModal}
        token={token || ''}
        onClose={() => setBanModal({ open: false, user: null })}
        onSuccess={(msg) => addToast('success', msg)}
        onError={(msg) => addToast('error', msg)}
        onRefresh={fetchUsers}
      />
      <RestoreModal
        state={restoreModal}
        token={token || ''}
        onClose={() => setRestoreModal({ open: false, user: null })}
        onSuccess={(msg) => addToast('success', msg)}
        onError={(msg) => addToast('error', msg)}
        onRefresh={fetchUsers}
      />

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-6 text-slate-900 sm:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-teal-700">Administration</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Users</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage accounts, send warnings, suspend or restore access, and review moderation history.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="users-search"
              type="text"
              placeholder="Search by email or username…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <select
            id="users-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="all">All roles</option>
            <option value="user">User</option>
            <option value="client_admin">Client Admin</option>
            <option value="prohori_admin">Prohori Admin</option>
            <option value="admin">Admin</option>
            <option value="super_admin">Super Admin</option>
          </select>
          <select
            id="users-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="banned">Suspended</option>
          </select>
        </div>

        {/* Pending Client Admin Approvals (Super Admin only) */}
        {authUser?.role === 'super_admin' && pendingAdmins.length > 0 && (
          <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-teal-950">Pending Client Admin Approvals</h3>
                <p className="text-xs text-teal-700">Verify organization details before granting Client Admin access.</p>
              </div>
              <span className="rounded-full bg-teal-700 px-2.5 py-0.5 text-xs font-semibold text-white">
                {pendingAdmins.length} pending
              </span>
            </div>
            <div className="space-y-2">
              {pendingAdmins.map((pa) => (
                <div key={pa.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-100 bg-white px-4 py-2.5">
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {pa.username} <span className="text-xs text-slate-500">({pa.email})</span>
                    </div>
                    <div className="text-xs text-slate-600">
                      Org: <span className="font-medium">{pa.organization?.name || 'N/A'}</span>
                      {pa.organization?.domain ? ` • ${pa.organization.domain}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleApproval(pa.id, 'approve')}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                    >
                      <CheckCircle className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleApproval(pa.id, 'reject')}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Summary strip */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-stone-200 bg-white px-4 py-3.5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md">
            <div className="text-xs font-medium text-slate-500">Total users</div>
            <div className="mt-0.5 text-xl font-bold text-slate-900">{users.length}</div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md">
            <div className="text-xs font-medium text-amber-800">Warned</div>
            <div className="mt-0.5 text-xl font-bold text-amber-900">
              {users.filter((u) => u.warnings_count > 0).length}
            </div>
          </div>
          <div className="rounded-2xl border border-red-200 bg-red-50/70 px-4 py-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-red-300 hover:shadow-md">
            <div className="text-xs font-medium text-red-800">Suspended</div>
            <div className="mt-0.5 text-xl font-bold text-red-900">
              {users.filter(isBanned).length}
            </div>
          </div>
        </div>

        <DataTable
          data={paginatedUsers}
          columns={columns}
          loading={loading}
          emptyMessage="No users found"
          onRowClick={(u) => setSelectedUser(u)}
        />

        {totalPages > 1 && (
          <div className="flex items-center justify-between text-sm text-slate-600">
            <div>
              Showing {(currentPage - 1) * itemsPerPage + 1} to{' '}
              {Math.min(currentPage * itemsPerPage, filteredUsers.length)} of {filteredUsers.length}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-stone-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-stone-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}

        <UserDetailModal
          isOpen={!!selectedUser}
          onClose={() => setSelectedUser(null)}
          user={selectedUser}
          onWarn={(u) => setWarnModal({ open: true, user: u })}
          onBan={(u) => setBanModal({ open: true, user: u })}
          onRestore={(u) => setRestoreModal({ open: true, user: u })}
          onUpdated={fetchUsers}
        />
      </div>
    </>
  );
}
