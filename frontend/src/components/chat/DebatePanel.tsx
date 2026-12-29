import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, CheckCircle, XCircle, Scale, Loader2, CircleDot, Fingerprint, FileSearch, Activity, ExternalLink } from 'lucide-react';
import { AgentDebateStage, DebateAgentDetails } from '@/components/agents/AgentDebateStage';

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
  /** Optional debate ID to link to the full 4-agent transcript. */
  debateId?: string;
  /** Detected attack types if any. */
  attackTypes?: string[];
  /** Per-agent reasoning from the backend debate transcript. */
  agentDetails?: DebateAgentDetails;
  /** Live draft prompt being typed by the user for typing-aware bot reactions. */
  draftPrompt?: string;
  /** End-to-end backend processing latency in milliseconds. */
  processingTimeMs?: number;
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
  debateId,
  attackTypes,
  agentDetails,
  draftPrompt,
  processingTimeMs,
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
    <aside className="security-analysis-panel flex w-full flex-col overflow-y-auto border-l border-stone-200 bg-[#f3f2ee] p-4 xl:w-80 2xl:w-96 xl:p-5">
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

      <AgentDebateStage
        mode="compact"
        isLoading={isLoading}
        verdict={verdict}
        details={agentDetails}
        draftPrompt={draftPrompt}
        processingTimeMs={processingTimeMs}
        className="mb-4"
      />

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
              {attackTypes && attackTypes.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {attackTypes.map((type) => (
                    <span key={type} className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 border border-rose-200">
                      {type.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              )}
              {debateId && (
                <Link
                  to={`/debates/${debateId}`}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 underline underline-offset-4"
                >
                  View full 4-agent transcript <ExternalLink className="h-3.5 w-3.5" />
                </Link>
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
            <div className="space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><Shield className="h-5 w-5" /></div>
                  <div><h4 className="text-sm font-semibold text-slate-900">Protection is ready</h4><p className="mt-0.5 text-xs text-slate-500">Waiting for your first prompt</p></div>
                </div>
                <p className="text-xs leading-5 text-slate-600">Risk signals and the decision explanation appear here after a message is checked.</p>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between"><h4 className="text-xs font-semibold text-slate-800">Checks in this workspace</h4><span className="rounded-full bg-[#f3f2ee] px-2 py-1 text-[10px] font-medium text-slate-500">On</span></div>
                <ul className="space-y-1.5">
                  {[
                    { icon: Fingerprint, label: 'Instruction override' },
                    { icon: FileSearch, label: 'Sensitive data' },
                    { icon: Activity, label: 'Risk decision' },
                  ].map(({ icon: Icon, label }) => <li key={label} className="flex min-h-9 items-center gap-2.5 rounded-lg px-2 text-xs text-slate-700"><Icon className="h-3.5 w-3.5 text-teal-700" />{label}<CircleDot className="ml-auto h-3 w-3 text-slate-300" /></li>)}
                </ul>
              </div>
              <p className="px-1 text-[11px] leading-5 text-slate-500">A security verdict is guidance for your workflow; review the reason before acting on sensitive requests.</p>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
