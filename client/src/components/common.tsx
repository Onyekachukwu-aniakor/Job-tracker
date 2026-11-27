import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Loader2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AVATAR_TONES, PAGE_SIZES } from '@/lib/constants';
import { dateParts, initials } from '@/lib/format';
import type { Pagination as PaginationData } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

/** Stable colour per name so the same company always gets the same avatar tone. */
function toneFor(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return AVATAR_TONES[Math.abs(h) % AVATAR_TONES.length];
}

export function Avatar({
  name,
  size = 'md',
  single = false,
  className,
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** One letter in the heading font (companies) instead of two initials (people). */
  single?: boolean;
  className?: string;
}) {
  const sizes = { sm: 'size-8 text-xs', md: 'size-9 text-sm', lg: 'size-12 text-lg', xl: 'size-14 text-xl' };
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-bold',
        single && 'font-heading font-normal',
        sizes[size],
        toneFor(name),
        className,
      )}
    >
      {single ? (name.trim()[0] ?? '?').toUpperCase() : initials(name)}
    </span>
  );
}

/** Round day/month badge used for deadlines and interviews. */
export function DateCircle({
  date,
  tone = 'soft',
  className,
}: {
  date: string;
  tone?: 'solid' | 'soft' | 'sage' | 'sage-soft' | 'dark';
  className?: string;
}) {
  const { day, month } = dateParts(date);
  const tones = {
    solid: 'bg-terracotta text-cream',
    soft: 'bg-terracotta-200 text-terracotta-800',
    sage: 'bg-sage text-cream',
    'sage-soft': 'bg-sage-200 text-sage-800',
    dark: 'bg-terracotta text-cream',
  };
  return (
    <span
      className={cn(
        'flex size-12 shrink-0 flex-col items-center justify-center rounded-full leading-none',
        tones[tone],
        className,
      )}
    >
      <b className="text-base">{day}</b>
      <span className="mt-0.5 text-[10px] font-semibold">{month}</span>
    </span>
  );
}

export function PageHeader({
  title,
  count,
  kicker,
  actions,
  back,
  className,
}: {
  title: ReactNode;
  count?: number;
  kicker?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex flex-wrap items-end gap-x-4 gap-y-3', className)}>
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1.5">
        {back}
        {kicker && <span className="text-[13px] font-bold tracking-[0.06em] text-sand-700 uppercase">{kicker}</span>}
        <h1 className="flex items-baseline gap-3 text-[32px] leading-[1.05] sm:text-[40px]">
          <span className="min-w-0 break-words">{title}</span>
          {count !== undefined && <span className="text-sand-400">{count}</span>}
        </h1>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-4xl border-2 border-dashed border-border px-6 py-12 text-center',
        className,
      )}
    >
      <span className="grid size-14 place-items-center rounded-full bg-terracotta-100 text-terracotta-700">
        <Icon className="size-6" strokeWidth={2.75} />
      </span>
      <h3 className="text-xl">{title}</h3>
      {description && <p className="max-w-sm text-sm text-sand-700">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn('rounded-4xl bg-surface p-5 sm:p-6', className)}>{children}</section>;
}

export function SectionTitle({ children, aside, className }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-baseline gap-3', className)}>
      <h2 className="text-[22px]">{children}</h2>
      {aside && <div className="ml-auto text-sm">{aside}</div>}
    </div>
  );
}

export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('text-xs font-bold tracking-[0.06em] text-sand-700 uppercase', className)}>{children}</span>;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-4 animate-spin', className)} strokeWidth={2.75} />;
}

export function FullPageSpinner() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-3 text-sand-700">
        <span className="grid size-12 animate-pulse place-items-center rounded-full bg-terracotta">
          <span className="size-4 rounded-full bg-cream" />
        </span>
      </div>
    </div>
  );
}

export function RowSkeletons({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14 rounded-full bg-surface" />
      ))}
    </div>
  );
}

/** Label + control + error message. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={htmlFor} className="text-xs font-semibold text-ink/70">
        {label}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="px-1 text-xs font-semibold text-destructive">
          {error}
        </p>
      ) : (
        hint && <p className="px-1 text-xs text-sand-700">{hint}</p>
      )}
    </div>
  );
}

/** Segmented pill choice (job type, work setup, status...). */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  renderLabel,
  allowNone = false,
  className,
  ariaLabel,
}: {
  options: readonly T[];
  value: T | null | undefined;
  onChange: (value: T | null) => void;
  renderLabel?: (value: T) => ReactNode;
  allowNone?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('flex flex-wrap gap-1.5', className)}>
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(active && allowNone ? null : opt)}
            className={cn(
              'inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors',
              active ? 'bg-ink text-cream' : 'bg-background hover:bg-sand-200',
            )}
          >
            {renderLabel ? renderLabel(opt) : opt}
          </button>
        );
      })}
    </div>
  );
}

export function PaginationBar({
  pagination,
  onPageChange,
  onLimitChange,
  className,
}: {
  pagination: PaginationData;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  className?: string;
}) {
  const { page, limit, total, totalPages } = pagination;
  if (total === 0) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  // Compact page list: 1 … 4 5 6 … 12
  const pages: (number | '…')[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) pages.push(p);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 text-[13px] text-sand-800', className)}>
      <span>
        <b className="text-ink">
          {from}–{to}
        </b>{' '}
        of {total}
      </span>
      {onLimitChange && (
        <label className="flex items-center gap-2">
          Rows
          <Select value={String(limit)} onValueChange={(v) => onLimitChange(Number(v))}>
            <SelectTrigger size="sm" className="h-8 gap-1 border-none bg-surface px-3 font-bold" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      )}
      <nav aria-label="Pagination" className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-ink"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft strokeWidth={2.75} />
        </Button>
        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="px-1">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === page ? 'page' : undefined}
              className={cn(
                'grid size-9 cursor-pointer place-items-center rounded-full font-semibold text-ink transition-colors',
                p === page ? 'bg-ink text-cream' : 'hover:bg-surface',
              )}
            >
              {p}
            </button>
          ),
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-ink"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight strokeWidth={2.75} />
        </Button>
      </nav>
    </div>
  );
}

/** Small key/value tile ("Salary  165k–190k / yr"). */
export function InfoTile({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-0.5 rounded-2xl bg-background px-4 py-3', className)}>
      <span className="text-xs text-sand-700">{label}</span>
      <span className="truncate text-sm font-bold">{value || '—'}</span>
    </div>
  );
}
