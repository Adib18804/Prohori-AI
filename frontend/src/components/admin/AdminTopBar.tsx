import { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Menu, Search, Bell, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

interface AdminTopBarProps {
  onMenuClick: () => void;
}

export default function AdminTopBar({ onMenuClick }: AdminTopBarProps) {
  const location = useLocation();
  const { user, isSuperAdmin } = useAuth();
  const isProhoriAdmin = user?.role === 'prohori_admin' || user?.role === 'admin';
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const getBreadcrumb = () => {
    const path = location.pathname.split('/').filter(Boolean);
    if (path.length === 1) return 'Overview';
    return path[path.length - 1].charAt(0).toUpperCase() + path[path.length - 1].slice(1);
  };

  const formatTime = (date: Date) => {
    return date.toUTCString().replace('GMT', 'UTC');
  };

  return (
    <header className="sticky top-0 z-30 flex min-h-[4rem] shrink-0 items-center gap-2 border-b border-stone-200 bg-[#f3f2ee] px-3 py-2.5 sm:min-h-[4.5rem] sm:gap-4 sm:px-6 lg:gap-6">
      {/* Mobile menu button — hidden on desktop where the sidebar is always visible */}
      <button
        onClick={onMenuClick}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-white lg:hidden"
        aria-label="Open profile and admin navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Breadcrumb */}
      <div className="flex-1 min-w-0">
        <div className="mb-0.5 text-[10px] font-bold uppercase leading-none tracking-[0.16em] text-teal-700">
          {isSuperAdmin ? 'Super Admin Control Center' : isProhoriAdmin ? 'Prohori Technical Support' : 'Control Center'}
        </div>
        <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-xl">
          {getBreadcrumb()}
        </h1>
      </div>

      {/* Search Bar */}
      <div className="hidden md:flex items-center gap-2 flex-1 max-w-md">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search... (⌘K)"
          className="w-full rounded-xl border border-stone-300 bg-white py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-500 transition-all focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        {/* UTC Clock */}
        <div className="hidden font-mono text-[11px] text-slate-500 xl:block">
          {formatTime(currentTime)}
        </div>

        {/* Notifications */}
        <button
          className="relative flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-white"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5 text-[#8B8B9E]" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-[#EF4444] rounded-full"></span>
        </button>

        {/* Back to Chat (hidden for super_admin and prohori_admin) */}
        {!isSuperAdmin && !isProhoriAdmin && (
          <Link
            to="/chat"
            className="hidden items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 sm:flex"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Chat</span>
          </Link>
        )}
      </div>
    </header>
  );
}
