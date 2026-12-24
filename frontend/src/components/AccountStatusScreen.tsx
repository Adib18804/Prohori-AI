import { AlertOctagon, ArrowLeft, CalendarClock, LifeBuoy } from 'lucide-react';
import { ProhoriBrand } from '@/components/brand/ProhoriBrand';

export interface SuspensionInfo {
  account_status: 'temporary' | 'permanent';
  message?: string;
  reason?: string;
  started_at?: string | null;
  ends_at?: string | null;
  appeal_note?: string;
}

interface AccountStatusScreenProps {
  info: SuspensionInfo;
  onBack: () => void;
  onAppeal?: () => void;
}

function formatDate(value?: string | null): string {
  if (!value) return 'Not recorded';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Not recorded';
  return parsed.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AccountStatusScreen({ info, onBack, onAppeal }: AccountStatusScreenProps) {
  const isPermanent = info.account_status === 'permanent';

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#fbfaf8] px-4 py-10 text-slate-900">
      <section
        role="alert"
        className={`w-full max-w-lg rounded-3xl border bg-white p-6 shadow-sm sm:p-8 ${
          isPermanent ? 'border-red-200' : 'border-orange-200'
        }`}
      >
        <div className="mb-6 flex items-center justify-between gap-3">
          <ProhoriBrand size="sm" subtitle="Account status" />
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              isPermanent
                ? 'bg-red-50 text-red-800 border border-red-200'
                : 'bg-orange-50 text-orange-800 border border-orange-200'
            }`}
          >
            <AlertOctagon className="h-3.5 w-3.5" />
            {isPermanent ? 'Permanent suspension' : 'Temporary suspension'}
          </span>
        </div>

        <div
          className={`rounded-2xl border p-5 ${
            isPermanent
              ? 'border-red-200 bg-red-50/80 text-red-950'
              : 'border-orange-200 bg-orange-50/80 text-orange-950'
          }`}
        >
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {isPermanent
              ? 'Your account has been permanently suspended'
              : 'Your account is temporarily suspended'}
          </h1>
          <p className="mt-2 text-sm leading-6 opacity-90">
            {info.message ||
              (isPermanent
                ? 'Access to this account has been disabled due to a policy violation.'
                : 'Access is paused until the suspension period ends.')}
          </p>
        </div>

        <dl className="mt-5 space-y-3">
          <div className="rounded-xl border border-stone-200 bg-[#f7f6f2] p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Reason
            </dt>
            <dd className="mt-1 break-words text-sm font-medium text-slate-900">
              {info.reason || 'Security policy violation'}
            </dd>
          </div>

          <div className={`grid gap-3 ${isPermanent ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
            <div className="rounded-xl border border-stone-200 bg-[#f7f6f2] p-4">
              <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <CalendarClock className="h-3.5 w-3.5" />
                {isPermanent ? 'Suspended on' : 'Start date'}
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {formatDate(info.started_at)}
              </dd>
            </div>

            {!isPermanent && (
              <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-4">
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-orange-800">
                  <CalendarClock className="h-3.5 w-3.5" />
                  End date
                </dt>
                <dd className="mt-1 text-sm font-semibold text-orange-950">
                  {formatDate(info.ends_at)}
                </dd>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-teal-950">
            <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-teal-800">
              <LifeBuoy className="h-3.5 w-3.5" />
              Support & appeal
            </dt>
            <dd className="mt-1 text-sm leading-6">
              {info.appeal_note ||
                'If you believe this action was a mistake, please contact the Prohori AI administrator or support team to request a review.'}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          {onAppeal && (
            <button
              type="button"
              onClick={onAppeal}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-900 transition hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
            >
              <LifeBuoy className="h-4 w-4" />
              Appeal via Support
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </button>
        </div>
      </section>
    </main>
  );
}
