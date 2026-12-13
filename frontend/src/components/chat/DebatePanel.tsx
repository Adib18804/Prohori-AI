import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, CheckCircle, XCircle, Scale, Loader2 } from 'lucide-react';

interface DebatePanelProps {
  /**
   * True while the backend is processing the 4‑agent debate.
   */
  isLoading: boolean;
  /** Verdict returned by the backend (e.g. "ALLOW", "BLOCK", "REDACT"). */
  verdict?: string;
  /** Risk classification from the triage step (e.g. "SAFE", "SUSPICIOUS", "MALICIOUS"). */
  riskLevel?: string;
  /** Optional human‑readable reason supplied by the backend. */
  reason?: string;
  /** Confidence score between 0 and 1. */
  confidence?: number;
}

/**
 * Animated security analysis panel used on the Chat page.
 *
 * - Shows a radar‑style loading animation while `isLoading` is true.
 * - After loading finishes it displays a verdict card with colour‑coded styling.
 * - The component is fully responsive: a fixed sidebar on desktop and a bottom‑sheet style
 *   panel on mobile (handled by the parent). No external packages are required beyond the
 *   already‑installed `framer-motion` and `lucide-react`.
 */
export default function DebatePanel({
  isLoading,
  verdict,
  riskLevel,
  reason,
  confidence,
}: DebatePanelProps) {
  // Control step‑by‑step messages during the loading animation.
  const steps = [
    '🛡️ Triage Agent: Scanning intent',
    '⚖️ Prosecutor Agent: Evaluating threat',
    '🛡️ Defender Agent: Counter‑analysis',
    '🏛️ Judge Agent: Rendering verdict',
  ];
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      setStepIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setStepIndex((i) => (i + 1) % steps.length);
    }, 1500);
    return () => clearInterval(interval);
  }, [isLoading]);

  // Helper to pick a colour based on the verdict.
  const verdictColor = verdict === 'ALLOW' ? 'text-emerald-700' : verdict === 'REDACT' ? 'text-amber-700' : 'text-rose-700';

  // Radar animation – three concentric circles that pulse.
  const Radar = () => (
    <div className="relative flex size-48 items-center justify-center">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="absolute size-full rounded-full border border-[#3B82F6]/30"
          animate={{ scale: [1, 1.5, 1], opacity: [0.6, 0.2, 0.6] }}
          transition={{ repeat: Infinity, duration: 2.5, delay: i * 0.4, ease: 'easeInOut' }}
        />
      ))}
      <motion.div
        className="size-8 rounded-full bg-[#3B82F6]"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 4, ease: 'linear' }}
      />
    </div>
  );

  return (
    <div className="flex w-full flex-col overflow-y-auto border-l border-stone-200 bg-[#f3f2ee] p-4 xl:w-80 2xl:w-96 xl:p-5">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal-200 bg-teal-50">
          <Shield className="h-5 w-5 text-teal-700" />
        </div>
        <div>
          <h3 className="font-semibold text-slate-900">Security analysis</h3>
          <p className="text-xs text-slate-500">Prompt risk assessment</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center gap-4">
          <Radar />
          <p className="text-center text-sm font-medium text-slate-700">{steps[stepIndex]}</p>
          <Loader2 className="animate-spin text-teal-700" size={24} />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Verdict Card */}
          {verdict && (
            <div className={`rounded-xl border bg-white p-4 shadow-sm ${verdict === 'ALLOW' ? 'border-emerald-200' : verdict === 'REDACT' ? 'border-amber-200' : 'border-rose-200'}`}>
              <div className="flex items-center gap-2 mb-2">
                {verdict === 'ALLOW' && <CheckCircle className="w-5 h-5 text-[#10B981]" />}
                {verdict === 'BLOCK' && <XCircle className="w-5 h-5 text-[#EF4444]" />}
                {verdict === 'REDACT' && <Scale className="w-5 h-5 text-[#F59E0B]" />}
                <h4 className={`text-sm font-semibold ${verdictColor}`}>Final Verdict: {verdict}</h4>
              </div>
              {confidence !== undefined && (
                <div className="flex justify-between text-xs mb-2">
                  <span className="text-slate-500">Confidence</span>
                  <span className="font-semibold text-slate-800">{(confidence * 100).toFixed(0)}%</span>
                </div>
              )}
              {reason && (
                <p className="text-sm leading-6 text-slate-600">
                  {reason}
                </p>
              )}
            </div>
          )}

          {/* Risk Level */}
          {riskLevel && (
            <div className="rounded-xl border border-sky-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="w-5 h-5 text-[#3B82F6]" />
                <h4 className="text-sm font-semibold text-sky-800">Risk level</h4>
              </div>
              <p className="text-sm font-semibold text-slate-800 capitalize">{riskLevel}</p>
            </div>
          )}

          {!verdict && !riskLevel && (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-100 to-cyan-100 text-indigo-700">
                <Shield className="h-6 w-6" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900">Ready to protect your prompt</h4>
              <p className="mt-2 max-w-xs text-xs leading-5 text-slate-600">
                Send a message to see its risk assessment and security verdict here.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
