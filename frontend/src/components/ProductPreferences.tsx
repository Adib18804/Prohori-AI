import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

export default function ProductPreferences() {
  const { token } = useAuth();
  const [language, setLanguage] = useState<'en' | 'bn'>('en');
  const [updates, setUpdates] = useState(true);
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!token) return;
    void fetch(`${API_BASE_URL}/product/preferences`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { setLanguage(data.language); setUpdates(data.notification_updates); })
      .catch(() => setStatus('Could not load preferences.'));
  }, [token]);
  const save = async () => {
    setStatus('');
    try {
      const response = await fetch(`${API_BASE_URL}/product/preferences`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ language, notification_updates: updates }) });
      if (!response.ok) throw new Error();
      setStatus('Preferences saved.');
    } catch { setStatus('Could not save preferences.'); }
  };
  return <section className="mb-5 space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
    <h2 className="text-lg font-semibold">Workspace preferences</h2>
    <label className="block text-sm font-medium">Preferred language<select value={language} onChange={e => setLanguage(e.target.value as 'en' | 'bn')} className="mt-2 block w-full rounded-xl border border-stone-300 bg-white p-3"><option value="en">English</option><option value="bn">বাংলা</option></select></label>
    <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={updates} onChange={e => setUpdates(e.target.checked)} /> Receive product updates</label>
    <button onClick={() => void save()} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white">Save preferences</button>
    {status && <p role="status" className="text-sm text-slate-600">{status}</p>}
  </section>;
}
