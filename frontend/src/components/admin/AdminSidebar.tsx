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

      <aside className="relative z-30 hidden h-full w-[4.5rem] shrink-0 flex-col items-center border-r border-stone-200 bg-[#f3f2ee] py-4 md:flex">
        <LinkToChatIcon />
        <button type="button" onClick={onOpen} aria-label="Open profile and admin navigation" className="mt-auto flex flex-col items-center gap-1 rounded-xl p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-teal-700 text-sm font-bold text-white">{user?.username?.charAt(0).toUpperCase() || 'A'}</span><span className="text-[9px] font-medium text-slate-500">Profile</span>
        </button>
      </aside>

      {isOpen && <aside className="fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-72 max-w-[88vw] flex-col border-r border-stone-200 bg-[#f3f2ee] text-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex h-20 items-center justify-between border-b border-stone-200 px-5">
          <div className="flex items-center gap-2">
            <ProhoriBrand size="sm" subtitle="Admin console" />
          </div>
          <button
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-6">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Control center</p>
          <div className="space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => onClose()}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 transition-all ${
                    isActive
                      ? 'border border-teal-200 bg-white text-teal-900 shadow-sm'
                      : 'text-slate-600 hover:bg-white/80 hover:text-slate-950'
                  }`
                }
              >
                <item.icon className="w-5 h-5" />
                <span className="text-sm font-medium">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        {/* User Footer */}
        <div className="border-t border-stone-200 p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-700 font-semibold text-white">
              {user?.username?.charAt(0).toUpperCase() || 'A'}
            </div>
            <div className="flex-1 min-w-0">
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
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-all hover:bg-rose-50 hover:text-rose-700"
            aria-label="Logout"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>}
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
