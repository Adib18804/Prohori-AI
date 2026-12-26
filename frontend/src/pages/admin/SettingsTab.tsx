import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, Save, Shield, Sliders } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config/api';

interface SettingsState {
  triage_threshold: number;
  debate_threshold: number;
  block_threshold: number;
  enable_rag: boolean;
  enable_ml_classifier: boolean;
  enable_parallel_agents: boolean;
  enable_debug_mode: boolean;
  warning_limit: number;
  warning_window_hours: number;
  ban_duration_hours: number;
  default_groq_model: string;
  default_mistral_model: string;
  embedding_model: string;
  fallback_model: string;
}

const DEFAULT_SETTINGS: SettingsState = {
  triage_threshold: 0.7,
  debate_threshold: 0.8,
  block_threshold: 0.9,
  enable_rag: true,
  enable_ml_classifier: false,
  enable_parallel_agents: true,
  enable_debug_mode: false,
  warning_limit: 3,
  warning_window_hours: 24,
  ban_duration_hours: 24,
  default_groq_model: 'llama-3.3-70b-versatile',
  default_mistral_model: 'mistral-large-latest',
  embedding_model: 'text-embedding-3-small',
  fallback_model: 'gemini-2.0-flash',
};

export default function SettingsTab() {
  const { token, logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editable, setEditable] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);

  const fetchSettings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        setError('Session expired. Please sign in again.');
        return;
      }
      if (res.ok) {
        const json = await res.json();
        setEditable(Boolean(json.editable));
        if (json.settings && typeof json.settings === 'object') {
          setSettings((prev) => ({ ...prev, ...json.settings }));
        }
      }
    } catch {
      setError('Could not load platform settings.');
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  const handleSave = async () => {
    if (!token) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/settings`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ settings }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.detail || 'Failed to save settings.');
      }
      setNotice('System settings saved to PostgreSQL successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex h-96 max-w-7xl items-center justify-center p-6">
        <div className="flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white px-5 py-3.5 text-sm font-medium text-slate-600 shadow-xs">
          <RefreshCw className="h-4 w-4 animate-spin text-teal-700" /> Loading system configuration...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-700">
            Platform Configuration
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">System Settings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure security pipeline thresholds, trust strike limits, and default model routing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || !editable}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-teal-800 hover:shadow-md disabled:opacity-50 sm:self-auto"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" /> {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" /> {error}
        </div>
      )}

      {!editable && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>Read-only view. Only a Super Admin can modify global system settings.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Security Thresholds */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Shield className="h-4 w-4 text-teal-700" /> Security Thresholds
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Risk score cutoffs controlling fast-lane escalation and automatic blocking.
          </p>

          <div className="mt-5 space-y-4">
            {(
              [
                ['triage_threshold', 'Triage Escalation Threshold'],
                ['debate_threshold', 'Multi-Agent Debate Threshold'],
                ['block_threshold', 'Auto-Block Threshold'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>{label}</span>
                  <span className="rounded-md bg-teal-50 px-2 py-0.5 font-mono text-teal-800">
                    {Number(settings[key]).toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.99}
                  step={0.05}
                  disabled={!editable}
                  value={settings[key]}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, [key]: parseFloat(e.target.value) }))
                  }
                  className="mt-2 w-full accent-teal-700"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Feature Flags */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Sliders className="h-4 w-4 text-teal-700" /> Pipeline Feature Flags
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Toggle active orchestration modules across the security gateway.
          </p>

          <div className="mt-5 space-y-3">
            {(
              [
                ['enable_rag', 'RAG Attack Memory', 'Retrieve curated attack fingerprints from pgvector'],
                ['enable_parallel_agents', 'Parallel Agent Debate', 'Run Prosecutor and Defender concurrently'],
                ['enable_ml_classifier', 'Local ML Classifier', 'Optional auxiliary classifier before LLM triage'],
                ['enable_debug_mode', 'Verbose Audit Diagnostics', 'Emit detailed pipeline timing telemetry'],
              ] as const
            ).map(([key, title, desc]) => {
              const active = Boolean(settings[key]);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!editable}
                  onClick={() => setSettings((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className="flex w-full items-center justify-between rounded-xl border border-stone-200 bg-[#fbfaf8] px-4 py-3 text-left transition hover:border-teal-300 hover:bg-white disabled:opacity-60"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{title}</p>
                    <p className="text-xs text-slate-500">{desc}</p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      active
                        ? 'bg-teal-700 text-white'
                        : 'border border-stone-200 bg-white text-slate-500'
                    }`}
                  >
                    {active ? 'Enabled' : 'Disabled'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Trust & Moderation */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Trust &amp; Auto-Suspend Policy</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            3-strike warning thresholds before automatic temporary suspension.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { key: 'warning_limit' as const, label: 'Strike Limit' },
              { key: 'warning_window_hours' as const, label: 'Window (Hours)' },
              { key: 'ban_duration_hours' as const, label: 'Auto-Ban (Hours)' },
            ].map((field) => (
              <label key={field.key} className="block text-xs font-semibold text-slate-700">
                {field.label}
                <input
                  type="number"
                  min={1}
                  disabled={!editable}
                  value={settings[field.key]}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      [field.key]: parseInt(e.target.value, 10) || 1,
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none disabled:bg-stone-100"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Default Models */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs transition-all duration-150 hover:border-teal-300/80 hover:shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Default Routing Models</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Primary and fallback model identifiers used across security agents.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {[
              { key: 'default_groq_model' as const, label: 'Primary Groq Model' },
              { key: 'default_mistral_model' as const, label: 'Primary Mistral Model' },
              { key: 'embedding_model' as const, label: 'Embedding Model' },
              { key: 'fallback_model' as const, label: 'Fallback Model' },
            ].map((field) => (
              <label key={field.key} className="block text-xs font-semibold text-slate-700">
                {field.label}
                <input
                  type="text"
                  disabled={!editable}
                  value={settings[field.key]}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-teal-600 focus:outline-none disabled:bg-stone-100"
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
