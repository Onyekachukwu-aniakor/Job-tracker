import { cn } from '@/lib/utils';

/** Brand mark from the mockups: a terracotta circle with a cream centre. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn('grid size-10 shrink-0 place-items-center rounded-full bg-terracotta', className)} aria-hidden>
      <span className="size-[35%] rounded-full bg-cream" />
    </span>
  );
}

export function Logo({ className, textClassName }: { className?: string; textClassName?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <LogoMark className="size-8" />
      <span className={cn('font-heading text-xl', textClassName)}>Job Tracker</span>
    </span>
  );
}
