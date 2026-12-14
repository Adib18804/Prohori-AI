import { cn } from '@/lib/utils';

type BrandSize = 'sm' | 'md' | 'lg';

const markSize: Record<BrandSize, string> = {
  sm: 'h-8 w-8 rounded-[0.65rem]',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-12 w-12 rounded-2xl',
};

const wordSize: Record<BrandSize, string> = {
  sm: 'text-sm',
  md: 'text-[15px]',
  lg: 'text-lg',
};

export function ProhoriMark({ size = 'md', className }: { size?: BrandSize; className?: string }) {
  return (
    <span className={cn('inline-grid shrink-0 place-items-center bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 text-white shadow-sm', markSize[size], className)} aria-hidden="true">
      <svg viewBox="0 0 48 48" className="h-[72%] w-[72%]" fill="none">
        <path d="M24 5.8 38 11v10.1c0 10.1-5.6 17-14 21.1-8.4-4.1-14-11-14-21.1V11l14-5.2Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M16.5 23.8c2.1-3.1 4.6-4.7 7.5-4.7s5.4 1.6 7.5 4.7c-2.1 3.1-4.6 4.7-7.5 4.7s-5.4-1.6-7.5-4.7Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="24" cy="23.8" r="1.8" fill="currentColor" />
      </svg>
    </span>
  );
}

export function ProhoriBrand({
  size = 'md',
  subtitle,
  inverse = false,
  className,
}: {
  size?: BrandSize;
  subtitle?: string;
  inverse?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2.5', className)}>
      <ProhoriMark size={size} />
      <span className="min-w-0">
        <span className={cn('block truncate font-bold leading-tight tracking-tight', inverse ? 'text-white' : 'text-slate-950', wordSize[size])}>Prohori AI</span>
        {subtitle && <span className={cn('mt-0.5 block truncate text-[11px] font-medium leading-tight', inverse ? 'text-indigo-100/75' : 'text-slate-500')}>{subtitle}</span>}
      </span>
    </span>
  );
}
