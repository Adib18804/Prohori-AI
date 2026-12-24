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
    <span className={cn('inline-grid shrink-0 place-items-center bg-[#101b23] p-1', markSize[size], className)} aria-hidden="true">
      <img src="/prohori-mark.png" alt="" className="h-full w-full object-contain" />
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
        <span className={cn('block truncate font-bold leading-tight tracking-tight', inverse ? 'text-white' : 'text-slate-950', wordSize[size])}>Prohori <span className={inverse ? 'text-teal-300' : 'text-teal-700'}>AI</span></span>
        {subtitle && <span className={cn('mt-0.5 block truncate text-[11px] font-medium leading-tight', inverse ? 'text-indigo-100/75' : 'text-slate-500')}>{subtitle}</span>}
      </span>
    </span>
  );
}
