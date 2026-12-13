import { useEffect, useState } from 'react';
import { Navigate, Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Shield, ShieldCheck, LayoutDashboard, AlertTriangle, Settings, LogOut, MessagesSquare, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function Layout() {
  const { isAuthenticated, isAdmin, isSuperAdmin, logout, user } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isChatRoute = location.pathname === '/chat';

  useEffect(() => setMenuOpen(false), [location.pathname]);

  if (!isAuthenticated) return <Navigate to="/login" />;

  const navigation = [
    { name: 'Protected Chat', href: '/chat', icon: MessagesSquare },
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, adminOnly: true },
    { name: 'Incidents', href: '/incidents', icon: AlertTriangle, adminOnly: true },
    { name: 'Settings', href: '/settings', icon: Settings, adminOnly: true },
    { name: 'Admin Panel', href: '/admin', icon: ShieldCheck, superAdminOnly: true },
  ];
  const isActive = (href: string) => href === '/chat'
    ? location.pathname === '/chat' || location.pathname === '/protected-chat'
    : location.pathname.startsWith(href);

  const Sidebar = (
    <aside className="flex h-full w-full flex-col border-r border-indigo-950/40 bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-white md:w-64 md:flex-shrink-0">
      <div className="flex h-[4.5rem] items-center justify-between border-b border-white/10 px-4">
        <Link to="/chat" className="group flex items-center gap-2.5" onClick={() => setMenuOpen(false)}>
          <div className="rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 p-2.5 shadow-lg shadow-indigo-950/30 transition-transform group-hover:scale-105"><Shield className="h-5 w-5 text-white" /></div>
          <span><span className="block text-sm font-bold leading-tight tracking-tight text-white">Prohori AI</span><span className="text-[11px] text-indigo-200/70">Security workspace</span></span>
        </Link>
        <button type="button" onClick={() => setMenuOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-lg text-indigo-100 hover:bg-white/10 md:hidden" aria-label="Close navigation"><X className="h-5 w-5" /></button>
      </div>

      <div className="px-5 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-200/55">Workspace</div>
      <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {navigation.map((item) => {
          if (item.adminOnly && !isAdmin) return null;
          if (item.superAdminOnly && !isSuperAdmin) return null;
          const Icon = item.icon;
          const active = isActive(item.href);
          return <Link key={item.name} to={item.href} onClick={() => setMenuOpen(false)} className={cn(
            'flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all',
            active ? 'border-indigo-300/20 bg-gradient-to-r from-indigo-500/25 to-cyan-500/10 text-white shadow-inner shadow-indigo-950/20' : 'border-transparent text-indigo-100/75 hover:bg-white/10 hover:text-white',
          )}>
            <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-200' : ''}`} /><span>{item.name}</span>{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,.8)]" />}
          </Link>;
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-indigo-500 text-xs font-bold text-white">{user?.username?.[0]?.toUpperCase()}</div>
            <div className="min-w-0"><p className="truncate text-sm font-medium text-white">{user?.username}</p><p className="text-[11px] capitalize text-indigo-200/70">{user?.role}</p></div>
          </div>
          <button type="button" onClick={logout} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-indigo-100/70 transition hover:bg-red-400/10 hover:text-red-200" title="Logout" aria-label="Logout"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </aside>
  );

  return <div className="flex h-[100dvh] min-h-0 overflow-hidden bg-[linear-gradient(135deg,#f3f4fb_0%,#f8fbff_48%,#edf8fc_100%)]">
    <div className="hidden md:flex md:h-full">{Sidebar}</div>
    {menuOpen && <div className="fixed inset-0 z-50 md:hidden" role="presentation">
      <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} />
      <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">{Sidebar}</div>
    </div>}

    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-indigo-100 bg-white/80 px-3 shadow-sm backdrop-blur md:hidden">
        <Link to="/chat" className="flex items-center gap-2"><span className="rounded-lg bg-gradient-to-br from-indigo-600 to-cyan-500 p-1.5"><Shield className="h-4 w-4 text-white" /></span><span className="text-sm font-semibold text-slate-900">Prohori AI</span></Link>
        <button type="button" onClick={() => setMenuOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-lg text-indigo-700 hover:bg-indigo-50" aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
      </header>
      <main className={`relative min-h-0 min-w-0 flex-1 overflow-x-hidden ${isChatRoute ? 'overflow-hidden' : 'overflow-y-auto'}`}><Outlet /></main>
    </div>
  </div>;
}
