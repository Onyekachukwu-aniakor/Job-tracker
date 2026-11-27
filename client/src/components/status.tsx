import { cn } from '@/lib/utils';
import { STATUS_STYLES, type JobStatus } from '@/lib/constants';

export function StatusDot({ status, className }: { status: JobStatus; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2 shrink-0 rounded-full', STATUS_STYLES[status].dot, className)} />;
}

/** Pill badge in the status's colour. */
export function StatusBadge({ status, className }: { status: JobStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        STATUS_STYLES[status].badge,
        className,
      )}
    >
      {status}
    </span>
  );
}

/** Dot + label, as in the All Jobs rows. */
export function StatusLabel({ status, className }: { status: JobStatus; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-[13px] font-semibold whitespace-nowrap', className)}>
      <StatusDot status={status} />
      {status}
    </span>
  );
}
