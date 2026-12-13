import { AlertTriangle, Eye } from 'lucide-react';

interface WarningCardProps {
  warningsCount: number;
  warningsLeft: number;
  reason: string;
  onViewReasoning?: () => void;
  onUnderstood: () => void;
}

export default function WarningCard({
  warningsCount,
  warningsLeft,
  reason,
  onViewReasoning,
  onUnderstood,
}: WarningCardProps) {
  return (
    <div className="my-2 rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4 sm:p-5">
      <div className="flex items-start gap-3 sm:gap-4">
        <div className="hidden rounded-lg bg-amber-100 p-2.5 sm:block">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
        </div>
        <div className="flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold tracking-wide text-amber-900 sm:text-base">
              SECURITY WARNING {warningsCount}/3
            </h3>
            <span className="rounded-full border border-amber-700/15 bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
              {warningsLeft} warning{warningsLeft !== 1 ? 's' : ''} left
            </span>
          </div>
          <p className="mb-4 break-words text-sm leading-6 text-slate-200">
            {reason || 'Your last message was flagged as potentially malicious. Continuing this behavior may result in account suspension.'}
          </p>
          <div className="flex flex-wrap gap-3">
            {onViewReasoning && (
              <button
                onClick={onViewReasoning}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-amber-700/20 bg-white px-4 py-2 text-sm font-medium text-amber-900 transition-colors hover:bg-amber-50"
              >
                <Eye className="w-4 h-4" />
                View Reasoning
              </button>
            )}
              <button
              onClick={onUnderstood}
                className="min-h-11 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300"
            >
              I Understand
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
