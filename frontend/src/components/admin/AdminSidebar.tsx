import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  DollarSign,
  KeyRound,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Server,
  Settings,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { ProhoriBrand } from '../brand/ProhoriBrand';

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: LayoutGrid, end: true, superAdminOnly: false },
  { to: '/admin/organizations', label: 'Organizations', icon: Building2, superAdminOnly: false },
  { to: '/admin/support', label: 'Support inbox', icon: LifeBuoy, superAdminOnly: false },
  { to: '/admin/api-keys', label: 'API Keys', icon: KeyRound, superAdminOnly: false },
  { to: '/admin/requests', label: 'Requests', icon: Activity, superAdminOnly: false },
  { to: '/admin/attacks', label: 'Attacks', icon: ShieldAlert, superAdminOnly: false },
  { to: '/admin/users', label: 'Users', icon: Users, superAdminOnly: false },
  { to: '/admin/system', label: 'System', icon: Server, superAdminOnly: false },
  { to: '/admin/revenue', label: 'Revenue', icon: DollarSign, superAdminOnly: true },
  { to: '/admin/settings', label: 'Settings', icon: Settings, superAdminOnly: true },
];

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  isOpen,
  onClose,
  collapsed,
  onToggleCollapse,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isSuperAdmin = user?.role === 'super_admin';
  const visibleNavItems = navItems.filter((item) => !item.superAdminOnly || isSuperAdmin);

  const roleLabel =
    user?.role === 'super_admin'
      ? 'SUPER ADMIN'
      : user?.role === 'prohori_admin' || user?.role === 'admin'
      ? 'PROHORI ADMIN'
      : (user?.role || 'ADMIN').toUpperCase();

  const consoleSubtitle = isSuperAdmin ? 'Super Admin' : 'Technical Support';

  const initial = (user?.username || user?.email || 'A').charAt(0).toUpperCase();

  const renderNavLinks = (isCollapsed: boolean, onItemClick?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
      {!isCollapsed && (
        <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {isSuperAdmin ? 'Control Center' : 'Support Operations'}
        </div>
      )}
      {visibleNavItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onItemClick}
            title={isCollapsed ? item.label : undefined}
            aria-label={item.label}
            className={({ isActive }) =>
              `group flex items-center ${
                isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2'
              } rounded-xl text-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/35 ${
                isActive
                  ? 'bg-white text-teal-800 shadow-sm border border-slate-200/70 font-medium'
                  : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 border border-transparent'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-teal-700' : 'text-slate-500 group-hover:text-slate-700'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!isCollapsed && isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-600 shrink-0" />
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  const renderFooter = (isCollapsed: boolean) => (
    <div className="p-2.5 border-t border-slate-200/80">
      {isCollapsed ? (
        <div className="flex flex-col items-center gap-2">
          <div
            title={`${user?.username || 'Admin'} (${roleLabel})`}
            className="w-8 h-8 rounded-full bg-teal-700 text-white text-xs font-semibold flex items-center justify-center"
          >
            {initial}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-white/80 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-white/60 border border-slate-200/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-teal-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initial}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user?.username || 'Admin'}
              </p>
              <p className="text-[10px] font-semibold tracking-wide text-teal-700 truncate">
                {roleLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-white transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-[#f3f2ee] border-r border-slate-200/80 h-screen sticky top-0 transition-all duration-200 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div
          className={`h-16 sm:h-20 flex items-center border-b border-slate-200/80 px-3 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed && (
            <Link to="/admin" className="min-w-0">
              <ProhoriBrand size="sm" subtitle={consoleSubtitle} />
            </Link>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white/80 transition-colors shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {renderNavLinks(collapsed)}
        {renderFooter(collapsed)}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
            onClick={onClose}
          />
          <aside className="relative w-64 max-w-[82vw] h-full bg-[#f3f2ee] border-r border-slate-200/80 flex flex-col shadow-xl z-10">
            <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200/80">
              <Link to="/admin" onClick={onClose}>
                <ProhoriBrand size="sm" subtitle={consoleSubtitle} />
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sidebar"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white/80 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNavLinks(false, onClose)}
            {renderFooter(false)}
          </aside>
        </div>
      )}
    </>
  );
};
