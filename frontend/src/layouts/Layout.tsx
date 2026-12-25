import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { ShieldCheck, LayoutDashboard, AlertTriangle, Settings, LogOut, MessagesSquare, Menu, X, User, CreditCard, Code2, LifeBuoy, BookOpen, Sparkles, Building2, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { WorkspaceNavigationContext } from '@/contexts/WorkspaceNavigationContext';
import { ProhoriBrand, ProhoriMark } from '@/components/brand/ProhoriBrand';
import NotificationBell from '@/components/NotificationBell';
import RealtimeAccountMonitor from '@/components/RealtimeAccountMonitor';

export default function Layout() {
  const { isAuthenticated, isAdmin, isSuperAdmin, logout, user } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const isChatRoute = location.pathname === '/chat';

  useEffect(() => {
    setMenuOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen && !profileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const onClickOutside = (event: MouseEvent) => {
      if (profileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [menuOpen, profileMenuOpen]);

  if (!isAuthenticated) {
    const target = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(target)}`} replace />;
  }

  if (isSuperAdmin || isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const isClientAdmin = user?.role === 'client_admin';
  const homeHref = isClientAdmin ? '/company-workspace' : '/chat';
  const canViewDeveloperPortal = isAdmin || isSuperAdmin || isClientAdmin || user?.role === 'developer';

  const navigation = [
    ...(!isClientAdmin ? [{ name: 'Protected Chat', href: '/chat', icon: MessagesSquare }] : []),
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: isClientAdmin ? 'Organization Console' : 'Company workspace', href: '/company-workspace', icon: Building2 },
    { name: 'Developer portal', href: '/developers', icon: Code2, developerOnly: true },
    { name: 'Incidents', href: '/incidents', icon: AlertTriangle, adminOnly: true },
    { name: 'Admin Panel', href: '/admin', icon: ShieldCheck, superAdminOnly: true },
  ];

  const profileMenuItems = [
    { name: 'Profile', href: '/profile', icon: User },
    { name: 'Settings', href: '/settings', icon: Settings },
    { name: 'Usage & billing', href: '/billing', icon: CreditCard },
    { name: 'Getting started', href: '/getting-started', icon: Sparkles },
    { name: 'Help center', href: '/help', icon: BookOpen },
    { name: 'Support center', href: '/support', icon: LifeBuoy },
  ];
  const isActive = (href: string) => href === '/chat'
    ? location.pathname === '/chat' || location.pathname === '/protected-chat'
    : location.pathname.startsWith(href);

  const Drawer = (
    <aside className="flex h-full w-full flex-col border-r border-stone-200 bg-[#f3f2ee] text-slate-900 shadow-2xl">
      <div className="flex h-[4.5rem] items-center justify-between border-b border-stone-200 px-4">
        <Link to={homeHref} className="group" onClick={() => setMenuOpen(false)}>
          <ProhoriBrand size="md" subtitle={isClientAdmin ? 'Organization console' : 'Security workspace'} />
        </Link>
        <button type="button" onClick={() => setMenuOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-white" aria-label="Close navigation"><X className="h-5 w-5" /></button>
      </div>
      <div className="px-5 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Workspace</div>
      <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {navigation.map((item) => {
          if (item.developerOnly && !canViewDeveloperPortal) return null;
          if (item.adminOnly && !isAdmin) return null;
          if (item.superAdminOnly && !isSuperAdmin) return null;
          const Icon = item.icon;
          const active = isActive(item.href);
          return <Link key={item.name} to={item.href} onClick={() => setMenuOpen(false)} className={cn(
            'flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all',
            active ? 'border-teal-200 bg-white text-teal-900 shadow-sm' : 'border-transparent text-slate-600 hover:bg-white/80 hover:text-slate-950',
          )}>
            <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} /><span>{item.name}</span>{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-teal-600" />}
          </Link>;
        })}
      </nav>
      <div ref={profileMenuRef} className="relative border-t border-stone-200 p-3">
        {profileMenuOpen && (
          <div
            role="menu"
            aria-label="Account and support menu"
            className="absolute bottom-full left-3 right-3 z-20 mb-2 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl"
          >
            {profileMenuItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setMenuOpen(false);
                  }}
                  className={cn(
                    'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                    active ? 'bg-teal-50 text-teal-900' : 'text-slate-700 hover:bg-stone-100 hover:text-slate-950',
                  )}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-teal-700' : 'text-slate-400')} />
                  <span>{item.name}</span>
                </Link>
              );
            })}
            <div className="my-1 border-t border-stone-100" />
            <button
              type="button"
              role="menuitem"
              onClick={logout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        )}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setProfileMenuOpen((prev) => !prev)}
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-white"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">{user?.username?.[0]?.toUpperCase() || 'U'}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900">{user?.username}</p>
              <p className="text-[11px] capitalize text-slate-500">{user?.role?.replace('_', ' ')}</p>
            </div>
            <ChevronUp className={cn('h-4 w-4 shrink-0 text-slate-400 transition-transform', profileMenuOpen && 'rotate-180')} />
          </button>
          <NotificationBell placement="up" />
        </div>
      </div>
    </aside>
  );

  return <div className="flex h-[100dvh] min-h-0 overflow-hidden bg-[#fbfaf8]">
    <RealtimeAccountMonitor />
    {/* Narrow profile rail keeps the workspace focused; the profile opens all navigation. */}
    <aside className={`${isChatRoute ? 'hidden' : 'hidden md:flex'} h-full w-[4.5rem] shrink-0 flex-col items-center border-r border-stone-200 bg-[#f3f2ee] py-4`}>
      <Link to={homeHref} aria-label="Prohori AI home" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"><ProhoriMark size="md" /></Link>
      <div className="mt-auto flex flex-col items-center gap-2">
        <NotificationBell placement="right" />
        <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open profile and navigation" aria-expanded={menuOpen} className="group flex flex-col items-center gap-1 rounded-xl p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-teal-700 text-sm font-bold text-white">{user?.username?.[0]?.toUpperCase() || 'U'}</span>
          <span className="text-[9px] font-medium text-slate-500">Profile</span>
        </button>
      </div>
    </aside>

    {menuOpen && <div className="fixed inset-0 z-[70]">
      <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-slate-950/25 backdrop-blur-[1px]" onClick={() => setMenuOpen(false)} />
      <div className="absolute inset-y-0 left-0 w-72 max-w-[88vw] animate-in slide-in-from-left duration-200 md:w-64">{Drawer}</div>
    </div>}

    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-stone-200 bg-[#f3f2ee] px-3 md:hidden">
        <Link to={homeHref} aria-label="Prohori AI home" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"><ProhoriBrand size="sm" /></Link>
        <div className="flex items-center gap-1"><NotificationBell /><button type="button" onClick={() => setMenuOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-white" aria-label="Open profile and navigation"><Menu className="h-5 w-5" /></button></div>
      </header>
      <main className={`relative min-h-0 min-w-0 flex-1 ${isChatRoute ? 'overflow-hidden' : 'overflow-x-hidden overflow-y-auto'}`}><WorkspaceNavigationContext.Provider value={() => setMenuOpen(true)}><Outlet /></WorkspaceNavigationContext.Provider></main>
    </div>
  </div>;
}
