import { Link } from 'react-router';
import {
  ArrowRight,
  ChevronRight,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Video,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { label, type JobStatus } from '@/lib/constants';
import { formatDate, formatDateTime, formatDuration, formatSalary, relativeDay, daysFromToday, dateParts } from '@/lib/format';
import type { JobDetail, JobListItem } from '@/lib/types';
import { useJob } from '@/hooks/api';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, InfoTile, Kicker } from '@/components/common';
import { StatusBadge, StatusDot, StatusLabel } from '@/components/status';

/** Contextual date for a job row: deadline/plan for Saved jobs, otherwise the applied date. */
export function jobDateLabel(job: Pick<JobListItem, 'applied_status' | 'deadline' | 'planned_apply_date' | 'applied_date'>) {
  if (job.applied_status === 'Saved') {
    if (job.deadline) {
      const n = daysFromToday(job.deadline);
      if (n >= 0 && n <= 7) return { text: n === 0 ? 'Due today' : `Due ${formatDate(job.deadline)}`, hot: true };
      return { text: `Due ${formatDate(job.deadline)}`, hot: false };
    }
    if (job.planned_apply_date) return { text: `Plan ${formatDate(job.planned_apply_date)}`, hot: false };
    return { text: 'Not applied', hot: false };
  }
  return { text: job.applied_date ? formatDate(job.applied_date) : '—', hot: false };
}

/** Pill row from All Jobs v2. */
export function JobRow({
  job,
  selected,
  onSelect,
  href,
}: {
  job: JobListItem;
  selected?: boolean;
  onSelect?: () => void;
  href: string;
}) {
  const date = jobDateLabel(job);
  const inner = (
    <>
      <span className="flex min-w-0 items-center gap-3">
        <Avatar name={job.company_name} single />
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-bold">{job.job_title}</span>
          <span className="truncate text-[12.5px] text-sand-700">
            {job.company_name}
            {job.location && ` · ${job.location}`}
          </span>
        </span>
      </span>
      <StatusLabel status={job.applied_status} />
      <span className={cn('hidden text-[13px] sm:block', date.hot ? 'font-bold text-terracotta-700' : 'text-sand-800')}>
        {date.text}
      </span>
      <span className="hidden text-right text-[13px] tabular-nums lg:block">
        {formatSalary(job.salary_min, job.salary_max, job.salary_period)}
      </span>
      <ChevronRight className="hidden size-4 text-sand-500 sm:block" strokeWidth={2.75} />
    </>
  );
  const cls = cn(
    'grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-full py-2 pr-5 pl-2 text-left text-sm transition-colors sm:grid-cols-[minmax(0,1fr)_120px_110px_22px] lg:grid-cols-[minmax(0,1fr)_120px_110px_130px_22px]',
    selected ? 'bg-surface ring-2 ring-terracotta ring-inset' : 'hover:bg-surface',
  );
  return onSelect ? (
    <button type="button" onClick={onSelect} className={cls} aria-pressed={selected}>
      {inner}
    </button>
  ) : (
    <Link to={href} className={cls}>
      {inner}
    </Link>
  );
}

export function JobListHeader() {
  return (
    <div className="hidden grid-cols-[minmax(0,1fr)_120px_110px_22px] gap-4 px-4 pb-2 text-xs font-semibold text-sand-700 sm:grid lg:grid-cols-[minmax(0,1fr)_120px_110px_130px_22px]">
      <span>Role</span>
      <span>Status</span>
      <span>Date</span>
      <span className="hidden text-right lg:block">Salary</span>
      <span />
    </div>
  );
}

const TRACK: JobStatus[] = ['Saved', 'Applied', 'Interviewing', 'Offer'];

/** Saved → Applied → Interviewing → Offer progress, with closed states called out. */
export function StatusTrack({ status }: { status: JobStatus }) {
  const closed = status === 'Rejected' || status === 'Withdrawn';
  const idx = TRACK.indexOf(status);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start">
        {TRACK.map((step, i) => {
          const done = !closed && i < idx;
          const current = !closed && i === idx;
          return (
            <div key={step} className="flex flex-1 flex-col gap-1.5">
              <div className="flex items-center">
                <span
                  className={cn(
                    'size-3.5 shrink-0 rounded-full',
                    done && 'bg-ink',
                    current && 'bg-terracotta ring-4 ring-terracotta-200',
                    !done && !current && 'bg-sand-300',
                  )}
                />
                {i < TRACK.length - 1 && (
                  <span className={cn('mx-1 h-[3px] flex-1 rounded-full', done ? 'bg-ink' : 'bg-sand-300')} />
                )}
              </div>
              <span className={cn('text-xs', current ? 'font-bold' : 'text-sand-700', done && 'text-ink')}>{step}</span>
            </div>
          );
        })}
      </div>
      {closed && (
        <span className="flex items-center gap-2 text-xs font-semibold text-sand-800">
          <StatusDot status={status} /> {status}
          {status === 'Rejected' ? ' by the company' : ' by you'}
        </span>
      )}
    </div>
  );
}

/** Dark "next interview" card. */
export function NextInterviewCard({ job }: { job: JobDetail }) {
  const next = job.interviews.find((i) => new Date(i.interview_date).getTime() >= Date.now());
  if (!next) return null;
  const { day, month } = dateParts(next.interview_date);
  return (
    <div className="flex items-center gap-3.5 rounded-3xl bg-ink p-4 text-cream">
      <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-full bg-terracotta leading-none">
        <b className="text-base">{day}</b>
        <span className="text-[10px] font-bold">{month}</span>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-xs text-sand-300">Next interview · {formatDateTime(next.interview_date)}</span>
        <span className="truncate text-[15px] font-bold">{next.title || next.interview_type || 'Interview'}</span>
      </div>
      {next.format && (
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-sand-800 px-2.5 py-1 text-xs font-semibold">
          <Video className="size-3" strokeWidth={2.75} />
          {next.format}
          {next.duration_minutes ? ` · ${formatDuration(next.duration_minutes)}` : ''}
        </span>
      )}
    </div>
  );
}

/** Right-hand preview panel (All Jobs v2, ≥1280px). */
export function JobPreviewPanel({ jobId }: { jobId: string }) {
  const { data: job, isPending } = useJob(jobId);

  if (isPending || !job) {
    return (
      <div className="flex flex-col gap-4 rounded-4xl bg-surface p-6">
        <Skeleton className="h-12 w-2/3 rounded-full bg-background" />
        <Skeleton className="h-9 w-full rounded-2xl bg-background" />
        <Skeleton className="h-24 w-full rounded-3xl bg-background" />
        <Skeleton className="h-40 w-full rounded-3xl bg-background" />
      </div>
    );
  }

  const contact = job.contacts.find((c) => c.job_id === job.id) ?? job.contacts[0];
  const latestNote = job.notes[0];

  return (
    <div className="flex flex-col overflow-hidden rounded-4xl bg-surface">
      <div className="relative flex flex-col gap-4 overflow-hidden p-6 pb-5">
        <span className="absolute -top-24 -right-16 size-56 rounded-full bg-terracotta-200" />
        <div className="relative flex items-center gap-3">
          <Avatar name={job.company.company_name} single size="lg" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[15px] font-bold">{job.company.company_name}</span>
            <span className="truncate text-[13px] text-sand-800">
              {[job.company.industry, job.location].filter(Boolean).join(' · ') || '—'}
            </span>
          </div>
          <Button asChild variant="secondary" size="icon-sm" className="bg-background" aria-label="Edit job">
            <Link to={`/jobs/${job.id}/edit`}>
              <Pencil strokeWidth={2.75} />
            </Link>
          </Button>
        </div>
        <h2 className="relative text-[28px] leading-[1.1]">{job.job_title}</h2>
        <div className="relative flex flex-wrap gap-1.5">
          <StatusBadge status={job.applied_status} />
          {[job.job_type, label(job.work_arrangement), label(job.job_source)].filter(Boolean).map((t) => (
            <span key={t} className="rounded-full border border-terracotta px-2.5 py-0.5 text-xs text-terracotta-700">
              {t}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-5 px-6 pb-6">
        <StatusTrack status={job.applied_status} />
        <NextInterviewCard job={job} />
        <div className="grid grid-cols-2 gap-2.5">
          <InfoTile label="Salary" value={formatSalary(job.salary_min, job.salary_max, job.salary_period)} />
          {job.applied_status === 'Saved' ? (
            <InfoTile
              label="Deadline"
              value={job.deadline ? `${formatDate(job.deadline)} · ${relativeDay(job.deadline)}` : '—'}
            />
          ) : (
            <InfoTile label="Applied" value={formatDate(job.applied_date, { year: 'numeric' })} />
          )}
          {job.applied_status === 'Offer' && job.offer_respond_by && (
            <InfoTile label="Respond by" value={formatDate(job.offer_respond_by)} className="col-span-2" />
          )}
          {job.applied_status === 'Withdrawn' && job.withdrawal_reason && (
            <InfoTile label="Reason" value={job.withdrawal_reason} className="col-span-2" />
          )}
          {job.applied_status === 'Rejected' && job.rejection_stage && (
            <InfoTile label="Stage reached" value={job.rejection_stage} className="col-span-2" />
          )}
        </div>

        {contact && (
          <div className="flex flex-col gap-2">
            <Kicker>Contact</Kicker>
            <div className="flex items-center gap-2.5">
              <Avatar name={contact.name} size="sm" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-bold">{contact.name}</span>
                <span className="truncate text-xs text-sand-700">{contact.job_title || label(contact.role) || 'Contact'}</span>
              </div>
              {contact.phone && (
                <Button asChild variant="secondary" size="icon-sm" className="bg-background" aria-label={`Call ${contact.name}`}>
                  <a href={`tel:${contact.phone}`}>
                    <Phone strokeWidth={2.75} />
                  </a>
                </Button>
              )}
              {contact.email && (
                <Button asChild variant="secondary" size="icon-sm" className="bg-background" aria-label={`Email ${contact.name}`}>
                  <a href={`mailto:${contact.email}`}>
                    <Mail strokeWidth={2.75} />
                  </a>
                </Button>
              )}
            </div>
          </div>
        )}

        {latestNote && (
          <div className="flex flex-col gap-2">
            <Kicker>Latest note</Kicker>
            <p className="line-clamp-4 text-sm leading-relaxed whitespace-pre-line">{latestNote.note}</p>
          </div>
        )}

        {(job.cover_letter || job.has_cover_letter_file) && (
          <Link
            to={`/jobs/${job.id}?tab=cover-letter`}
            className="flex items-center gap-2.5 rounded-full bg-sage-100 py-2 pr-4 pl-2 text-sage-900 hover:bg-sage-200"
          >
            <span className="grid size-8 place-items-center rounded-full bg-sage text-cream">
              <FileText className="size-4" strokeWidth={2.75} />
            </span>
            <span className="flex-1 text-[13px] font-semibold">Cover letter</span>
            <ArrowRight className="size-4" strokeWidth={2.75} />
          </Link>
        )}

        <div className="flex flex-wrap gap-2">
          <Button asChild className="flex-1">
            <Link to={`/jobs/${job.id}`}>Open job</Link>
          </Button>
          {job.job_url && (
            <Button asChild variant="outline">
              <a href={job.job_url} target="_blank" rel="noreferrer">
                <ExternalLink strokeWidth={2.75} /> Posting
              </a>
            </Button>
          )}
        </div>
        {job.location && (
          <span className="flex items-center gap-1.5 text-xs text-sand-700">
            <MapPin className="size-3.5" strokeWidth={2.75} />
            {job.location}
          </span>
        )}
      </div>
    </div>
  );
}
