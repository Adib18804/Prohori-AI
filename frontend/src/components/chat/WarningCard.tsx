import { AlertTriangle, Eye, X } from 'lucide-react';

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
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-amber-950"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
        <p className="min-w-0 text-sm leading-5">
          <span className="font-bold text-amber-950">
            Warning {warningsCount}/3
          </span>
          <span className="mx-1.5 text-amber-700">·</span>
          <span className="text-amber-900">
            {reason || 'Your last message was flagged as potentially malicious.'}
          </span>
          <span className="ml-2 inline-block rounded-full bg-amber-200/70 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
            {warningsLeft} left
          </span>
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {onViewReasoning && (
          <button
            type="button"
            onClick={onViewReasoning}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
          >
            <Eye className="h-3.5 w-3.5" />
            Details
          </button>
        )}
        <button
          type="button"
          onClick={onUnderstood}
          className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-600"
        >
          <X className="h-3.5 w-3.5" />
          Dismiss
        </button>
      </div>
    </div>
  );
}
