import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

export default function NotificationBell() {
  const { token } = useAuth();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!token) { setUnread(0); return; }
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/product/notifications`, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) return;
        const items: { read: boolean }[] = await response.json();
        if (active) setUnread(items.filter(item => !item.read).length);
      } catch { /* Keep the last count while the service is unavailable. */ }
    };
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    window.addEventListener('notifications-updated', refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('notifications-updated', refresh); };
  }, [token]);
  return <Link to="/notifications" aria-label={`Notifications, ${unread} unread`} className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-white focus-visible:ring-2 focus-visible:ring-teal-600">
    <Bell size={19}/>{unread > 0 && <span className="absolute right-0 top-0 min-w-5 rounded-full bg-teal-700 px-1 text-center text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
  </Link>;
}
