import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  LayoutDashboard,
  Users,
  DollarSign,
  Activity,
  Shield,
  Server,
  Settings,
  LifeBuoy,
  KeyRound,
  LogOut,
  X,
} from 'lucide-react';
import { ProhoriBrand, ProhoriMark } from '@/components/brand/ProhoriBrand';

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen: () => void;
}

const navItems = [
  { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/admin/users', icon: Users, label: 'Users', end: false },
  { to: '/admin/revenue', icon: DollarSign, label: 'Revenue', end: false },
  { to: '/admin/requests', icon: Activity, label: 'Requests', end: false },
  { to: '/admin/attacks', icon: Shield, label: 'Attacks', end: false },
  { to: '/admin/system', icon: Server, label: 'System', end: false },
  { to: '/admin/api-keys', icon: KeyRound, label: 'API Keys', end: false },
  { to: '/admin/support', icon: LifeBuoy, label: 'Support inbox', end: false },
  { to: '/admin/settings', icon: Settings, label: 'Settings', end: false },
];

export default function AdminSidebar({ isOpen, onClose, onOpen }: AdminSidebarProps) {
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
  };

  return (
    <>
      {/* Profile-driven navigation drawer */}
      {isOpen && (
        <button aria-label="Close admin navigation" className="fixed inset-0 z-40 bg-slate-950/25 backdrop-blur-[1px]" onClick={onClose} />
      )}

      <aside className="relative z-30 hidden h-full w-16 shrink-0 flex-col items-center border-r border-stone-200 bg-[#f3f2ee] py-3.5 md:flex">
        <LinkToChatIcon />
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open profile and admin navigation"
          title="Open admin menu"
          className="mt-auto flex flex-col items-center gap-1 rounded-xl p-1.5 transition-colors hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <span className="grid h-9 w-9 place-items-center rounded-full bg-teal-700 text-xs font-bold text-white shadow-sm">
            {user?.username?.charAt(0).toUpperCase() || 'A'}
          </span>
          <span className="text-[9px] font-medium text-slate-500">Menu</span>
        </button>
      </aside>

      {isOpen && (
        <aside className="fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-64 max-w-[85vw] flex-col border-r border-stone-200 bg-[#f3f2ee] text-slate-900 shadow-2xl">
          {/* Header */}
          <div className="flex h-[4.25rem] items-center justify-between border-b border-stone-200 px-4">
            <div className="flex items-center gap-2">
              <ProhoriBrand size="sm" subtitle="Admin console" />
            </div>
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white hover:text-slate-900"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-4">
            <p className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Control center
            </p>
            <div className="space-y-0.5">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => onClose()}
                  className={({ isActive }) =>
                    `flex min-h-10 items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium transition-all ${
                      isActive
                        ? 'border-teal-200 bg-white text-teal-900 shadow-sm'
                        : 'border-transparent text-slate-600 hover:bg-white/80 hover:text-slate-950'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                      {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-teal-600" />}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </nav>

          {/* User Footer */}
          <div className="border-t border-stone-200 p-3">
            <div className="mb-2 flex items-center gap-2.5 rounded-xl px-2 py-1.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white">
                {user?.username?.charAt(0).toUpperCase() || 'A'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-slate-900">
                  {user?.username}
                </div>
                <div className="text-[10px] font-bold tracking-wide text-teal-700">
                  {user?.role === 'super_admin' ? 'SUPER ADMIN' : 'ADMIN'}
                </div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex min-h-9 w-full items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-sm font-medium text-slate-600 transition-all hover:bg-rose-50 hover:text-rose-700"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </aside>
      )}
    </>
  );
}

function LinkToChatIcon() {
  const { isSuperAdmin } = useAuth();
  return (
    <Link
      to={isSuperAdmin ? '/admin' : '/chat'}
      aria-label={isSuperAdmin ? 'Prohori AI admin overview' : 'Open Prohori AI chat'}
      className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
    >
      <ProhoriMark size="md" />
    </Link>
  );
}
