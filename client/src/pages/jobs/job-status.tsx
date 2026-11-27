// client/design/Job Status.dc.html (+ Saved/Applied/Interviewing/Offer/Rejected/
// Withdrawn wrappers): GET /api/jobs?status=&sort=, GET /api/jobs/stats.
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useJobs, useJobStats } from '@/hooks/api';
import { useDebounced } from '@/hooks/use-utils';
import { JOB_STATUSES, STATUS_STYLES, label, statusFromPath, type JobStatus } from '@/lib/constants';
import {
  dateParts,
  daysFromToday,
  formatDate,
  formatDateTime,
  formatSalary,
  relativeDay,
} from '@/lib/format';
import type { JobListItem, JobListParams, JobStats } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, EmptyState, PaginationBar, RowSkeletons } from '@/components/common';

interface Column {
  header: string;
  cell: (j: JobListItem) => ReactNode;
  hot?: (j: JobListItem) => boolean;
  hide?: 'sm' | 'md';
}

interface FocusCard {
  key: string;
  big: string;
  small: string;
  title: string;
  sub: string;
  badge: string;
  meta: string;
  href?: string;
}

const waitDays = (j: JobListItem) => (j.applied_date ? -daysFromToday(j.applied_date) : null);
const shortSalary = (j: JobListItem) => {
  const v = j.salary_max ?? j.salary_min;
  if (v == null) return '—';
  return v >= 1000 ? `${Math.round(v / 1000)}k` : String(v);
};
const weekday = (d: string | null | undefined) =>
  d ? new Date(d.length <= 10 ? `${d}T12:00:00` : d).toLocaleDateString(undefined, { weekday: 'short' }) : '—';

interface StatusConfig {
  sort: NonNullable<JobListParams['sort']>;
  order: 'asc' | 'desc';
  sortLabel: string;
  focusTitle: string;
  stats: (s: JobStats) => [string, string][];
  columns: Column[];
  cards: (rows: JobListItem[], s?: JobStats) => FocusCard[];
}

const card = (j: JobListItem, big: string, small: string, badge: string, meta: string, title?: string, sub?: string): FocusCard => ({
  key: j.id,
  big,
  small,
  title: title ?? j.job_title,
  sub: sub ?? `${j.company_name}${j.location ? ` · ${j.location}` : ''}`,
  badge,
  meta,
  href: `/jobs/${j.id}`,
});

const CONFIG: Record<JobStatus, StatusConfig> = {
  Saved: {
    sort: 'deadline',
    order: 'asc',
    sortLabel: 'Deadline',
    focusTitle: 'Coming up this week',
    stats: (s) => [
      [String(s.saved.deadlinesNext7Days), 'Deadlines in 7 days'],
      [String(s.saved.plannedNext7Days), 'Planned this week'],
    ],
    columns: [
      { header: 'Deadline', cell: (j) => (j.deadline ? relativeOrDate(j.deadline) : '—'), hot: (j) => !!j.deadline && inWeek(j.deadline) },
      { header: 'Planned apply', cell: (j) => formatDate(j.planned_apply_date), hide: 'sm' },
      { header: 'Salary', cell: (j) => formatSalary(j.salary_min, j.salary_max, j.salary_period), hide: 'md' },
    ],
    cards: (rows) =>
      rows
        .filter((j) => (j.deadline && daysFromToday(j.deadline) >= 0) || j.planned_apply_date)
        .slice(0, 3)
        .map((j) => {
          const d = j.deadline ?? j.planned_apply_date!;
          const { day, month } = dateParts(d);
          return card(
            j,
            day,
            month,
            j.deadline ? `Deadline ${relativeDay(j.deadline).toLowerCase()}` : 'No deadline',
            j.planned_apply_date ? `Plan ${formatDate(j.planned_apply_date)}` : '',
          );
        }),
  },
  Applied: {
    sort: 'applied_date',
    order: 'asc',
    sortLabel: 'Applied, oldest',
    focusTitle: 'Worth a follow-up',
    stats: (s) => [
      [s.applied.averageWaitDays != null ? `${s.applied.averageWaitDays}d` : '—', 'Average wait'],
      [String(s.applied.quietOver7Days), 'Quiet over 7 days'],
    ],
    columns: [
      {
        header: 'Applied',
        cell: (j) => (j.applied_date ? `${formatDate(j.applied_date)} · ${waitDays(j)}d` : '—'),
        hot: (j) => (waitDays(j) ?? 0) >= 7,
      },
      { header: 'Source', cell: (j) => label(j.job_source) || '—', hide: 'sm' },
      { header: 'Salary', cell: (j) => formatSalary(j.salary_min, j.salary_max, j.salary_period), hide: 'md' },
    ],
    cards: (rows) =>
      rows
        .filter((j) => j.applied_date)
        .slice(0, 3)
        .map((j) => card(j, String(waitDays(j)), 'DAYS', 'No reply yet', `Applied ${formatDate(j.applied_date)}`)),
  },
  Interviewing: {
    sort: 'next_interview',
    order: 'asc',
    sortLabel: 'Next interview',
    focusTitle: 'Upcoming interviews',
    stats: (s) => [
      [String(s.interviewing.interviewsNext7Days), 'Interviews this week'],
      [weekday(s.interviewing.nextInterviewAt), 'Next one'],
    ],
    columns: [
      {
        header: 'Next round',
        cell: (j) => j.next_interview_title || j.next_interview_type || 'Scheduling',
        hot: (j) => !!j.next_interview_date && inWeek(j.next_interview_date),
      },
      { header: 'Date', cell: (j) => (j.next_interview_date ? formatDate(j.next_interview_date) : '—'), hide: 'sm' },
      { header: 'Contact', cell: (j) => j.primary_contact || '—', hide: 'md' },
    ],
    cards: (rows) =>
      rows
        .filter((j) => j.next_interview_date)
        .slice(0, 3)
        .map((j) => {
          const { day, month } = dateParts(j.next_interview_date!);
          return card(
            j,
            day,
            month,
            j.next_interview_format ?? 'Interview',
            formatDateTime(j.next_interview_date),
            j.next_interview_title || j.next_interview_type || 'Interview',
            `${j.company_name} · ${j.job_title}`,
          );
        }),
  },
  Offer: {
    sort: 'offer_respond_by',
    order: 'asc',
    sortLabel: 'Respond by',
    focusTitle: 'Your offers',
    stats: (s) => [
      [s.offer.highestSalary != null ? `${Math.round(s.offer.highestSalary / 1000)}k` : '—', 'Highest offer'],
      [weekday(s.offer.firstRespondBy), 'First deadline'],
    ],
    columns: [
      { header: 'Salary', cell: (j) => formatSalary(j.salary_min, j.salary_max, j.salary_period) },
      {
        header: 'Respond by',
        cell: (j) => (j.offer_respond_by ? formatDate(j.offer_respond_by, { weekday: 'short' }) : '—'),
        hot: (j) => !!j.offer_respond_by && inWeek(j.offer_respond_by),
        hide: 'sm',
      },
      { header: 'Source', cell: (j) => label(j.job_source) || '—', hide: 'md' },
    ],
    cards: (rows) =>
      rows
        .slice(0, 3)
        .map((j) =>
          card(
            j,
            shortSalary(j),
            j.salary_period.toUpperCase(),
            j.offer_respond_by ? `Respond by ${formatDate(j.offer_respond_by)}` : 'No response date',
            j.job_type ?? '',
          ),
        ),
  },
  Rejected: {
    sort: 'updated_at',
    order: 'desc',
    sortLabel: 'Most recent',
    focusTitle: 'Where it ended',
    stats: (s) => {
      const applied = s.rejected.byStage.find((b) => b.stage === 'Applied')?.count ?? 0;
      const later = s.rejected.byStage
        .filter((b) => !['Applied', 'Not recorded'].includes(b.stage))
        .reduce((n, b) => n + b.count, 0);
      return [
        [String(applied), 'After applying'],
        [String(later), 'After interviews'],
      ];
    },
    columns: [
      { header: 'Stage reached', cell: (j) => j.rejection_stage ?? '—', hot: (j) => j.rejection_stage === 'Final round' },
      { header: 'Closed', cell: (j) => formatDate(j.status_changed_at), hide: 'sm' },
      { header: 'Source', cell: (j) => label(j.job_source) || '—', hide: 'md' },
    ],
    cards: (_rows, s) =>
      (s?.rejected.byStage ?? []).slice(0, 3).map((b) => ({
        key: b.stage,
        big: String(b.count),
        small: b.count === 1 ? 'JOB' : 'JOBS',
        title: b.stage === 'Not recorded' ? 'Stage not recorded' : `Ended at: ${b.stage}`,
        sub: b.stage === 'Applied' ? 'Rejected after applying' : 'Rejected during the process',
        badge: b.stage,
        meta: '',
      })),
  },
  Withdrawn: {
    sort: 'updated_at',
    order: 'desc',
    sortLabel: 'Most recent',
    focusTitle: 'Why you stepped away',
    stats: (s) => [
      [String(s.withdrawn.thisQuarter), 'This quarter'],
      [String(s.withdrawn.afterInterviews), 'After interviews'],
    ],
    columns: [
      { header: 'Reason', cell: (j) => j.withdrawal_reason || '—' },
      { header: 'Withdrew', cell: (j) => formatDate(j.status_changed_at), hide: 'sm' },
      { header: 'Source', cell: (j) => label(j.job_source) || '—', hide: 'md' },
    ],
    cards: (rows) =>
      rows.slice(0, 3).map((j) => {
        const { day, month } = dateParts(j.status_changed_at);
        return card(j, day, month, j.withdrawal_reason || 'No reason recorded', '');
      }),
  },
};

function inWeek(d: string) {
  const local = d.length <= 10 ? d : new Date(d).toLocaleDateString('en-CA'); // en-CA = YYYY-MM-DD
  const n = daysFromToday(local);
  return n >= 0 && n < 7;
}
function relativeOrDate(d: string) {
  const n = daysFromToday(d);
  return n >= 0 && n < 7 ? relativeDay(d) : formatDate(d);
}

export default function JobStatusPage() {
  const { status: path } = useParams();
  const status = statusFromPath(path);
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const search = useDebounced(searchText.trim(), 300);
  const { data: stats } = useJobStats();
  const cfg = status ? CONFIG[status] : CONFIG.Saved;
  const { data, isPending } = useJobs(
    { status, sort: cfg.sort, order: cfg.order, page, limit: 25, search },
    { enabled: !!status },
  );

  if (!status) return <Navigate to="/jobs" replace />;
  const style = STATUS_STYLES[status];
  const dark = status === 'Rejected' || status === 'Withdrawn';
  const rows = data?.data ?? [];
  const cards = cfg.cards(rows, stats);
  const lower = status === 'Offer' ? 'offers' : status.toLowerCase();

  return (
    <div className="flex flex-col gap-7" key={status}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="scrollbar-none -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <div className="flex w-max gap-1 rounded-full bg-surface p-1">
            <Link to="/jobs" className="rounded-full px-4 py-2 text-[13px] font-semibold hover:bg-sand-300/50">
              All
            </Link>
            {JOB_STATUSES.map((s) => (
              <Link
                key={s}
                to={`/jobs/status/${STATUS_STYLES[s].path}`}
                onClick={() => {
                  setPage(1);
                  setSearchText('');
                }}
                className={cn(
                  'flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold whitespace-nowrap',
                  s === status ? 'bg-cream shadow-soft-sm' : 'hover:bg-sand-300/50',
                )}
              >
                <span className={cn('size-2 rounded-full', STATUS_STYLES[s].dot)} />
                {s}
                <span className="font-normal text-sand-700">{stats?.counts[s] ?? ''}</span>
              </Link>
            ))}
          </div>
        </div>
        <Button asChild className="ml-auto hidden md:inline-flex">
          <Link to={`/jobs/new?status=${status}`}>
            <Plus strokeWidth={2.75} /> Add job
          </Link>
        </Button>
      </div>

      <header className={cn('relative grid gap-6 overflow-hidden rounded-[2.2rem] p-7 sm:p-9 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end', style.tint)}>
        <span className={cn('absolute -top-36 -right-16 size-72 rounded-full opacity-85', style.hero)} />
        <span className="absolute -top-10 right-56 size-28 rounded-full bg-cream opacity-60" />
        <div className="relative flex flex-col gap-2.5">
          <span className="text-[13px] font-bold tracking-[0.06em] text-sand-800 uppercase">{style.kicker}</span>
          <h1 className="flex items-baseline gap-4 text-5xl leading-none sm:text-6xl">
            {status}
            <span className={dark ? 'text-sand-600' : 'text-cream'}>{stats?.counts[status] ?? ''}</span>
          </h1>
          <p className="max-w-[52ch] text-base text-sand-900">{style.blurb}</p>
        </div>
        {stats && (
          <div className="relative flex flex-wrap gap-2.5">
            {cfg.stats(stats).map(([value, text]) => (
              <div key={text} className="flex min-w-32 flex-col gap-1 rounded-3xl bg-cream px-5 py-4">
                <span className="font-heading text-3xl leading-none">{value}</span>
                <span className="text-[12.5px] text-sand-800">{text}</span>
              </div>
            ))}
          </div>
        )}
      </header>

      {cards.length > 0 && (
        <section className="flex flex-col gap-3.5">
          <h2 className="text-2xl">{cfg.focusTitle}</h2>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((c, i) => {
              const first = i === 0;
              const body = (
                <>
                  <div className="flex items-center gap-3.5">
                    <span
                      className={cn(
                        'flex size-14 shrink-0 flex-col items-center justify-center rounded-full leading-none',
                        first ? cn(style.dot, !dark && 'text-cream') : 'bg-cream',
                      )}
                    >
                      <b className="font-heading text-xl font-normal">{c.big}</b>
                      <span className="mt-0.5 text-[10px] font-bold">{c.small}</span>
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[15px] leading-tight font-bold">{c.title}</span>
                      <span className="truncate text-[13px] opacity-80">{c.sub}</span>
                    </div>
                  </div>
                  <div className="mt-auto flex items-center gap-2">
                    <span
                      className={cn('truncate rounded-full px-3 py-1 text-[12.5px] font-semibold', first ? 'bg-sand-800' : 'bg-cream')}
                    >
                      {c.badge}
                    </span>
                    <span className="ml-auto shrink-0 text-[13px] opacity-80">{c.meta}</span>
                  </div>
                </>
              );
              const cls = cn(
                'flex min-h-36 flex-col gap-4 rounded-4xl p-5 transition-transform hover:-translate-y-0.5',
                first ? 'bg-ink text-cream' : 'bg-surface',
              );
              return c.href ? (
                <Link key={c.key} to={c.href} className={cls}>
                  {body}
                </Link>
              ) : (
                <div key={c.key} className={cls}>
                  {body}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-3 pb-3">
          <h2 className="text-2xl">All {lower}</h2>
          <label className="relative ml-auto flex w-full items-center sm:w-72">
            <Search className="pointer-events-none absolute left-4 size-4 text-sand-700" strokeWidth={2.75} />
            <Input
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setPage(1);
              }}
              placeholder={`Search in ${lower}`}
              className="h-10 bg-transparent pl-11"
            />
          </label>
          <span className="text-[13px] text-sand-800">
            Sort <b className="text-ink">{cfg.sortLabel}</b>
          </span>
        </div>
        <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_22px] gap-4 px-4 pb-2 text-xs font-semibold text-sand-700 sm:grid md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_22px] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_22px]">
          <span>Role</span>
          {cfg.columns.map((c) => (
            <span key={c.header} className={cn(c.hide === 'sm' && 'hidden md:block', c.hide === 'md' && 'hidden lg:block')}>
              {c.header}
            </span>
          ))}
          <span />
        </div>
        {isPending ? (
          <RowSkeletons rows={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Search}
            title={search ? 'No matches' : `No ${lower} yet`}
            description={search ? 'Try a different search.' : `Jobs move here when their status is ${status}.`}
          />
        ) : (
          <>
            {rows.map((j, i) => (
              <Link
                key={j.id}
                to={`/jobs/${j.id}`}
                className={cn(
                  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-full py-2 pr-5 pl-2 text-sm transition-colors hover:bg-sand-300/40 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_22px] md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_22px] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_22px]',
                  i % 2 === 0 && 'bg-surface',
                )}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={j.company_name} single />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-bold">{j.job_title}</span>
                    <span className="truncate text-[12.5px] text-sand-700">
                      {j.company_name}
                      {j.location && ` · ${j.location}`}
                    </span>
                  </span>
                </span>
                {cfg.columns.map((c) => (
                  <span
                    key={c.header}
                    className={cn(
                      'truncate',
                      c.hot?.(j) && !dark ? 'font-bold text-terracotta-700' : 'text-sand-800',
                      c.hide === 'sm' && 'hidden md:block',
                      c.hide === 'md' && 'hidden lg:block',
                    )}
                  >
                    {c.cell(j)}
                  </span>
                ))}
                <ChevronRight className="hidden size-4 text-sand-500 sm:block" strokeWidth={2.75} />
              </Link>
            ))}
            {data && <PaginationBar pagination={data.pagination} onPageChange={setPage} />}
          </>
        )}
      </section>
    </div>
  );
}
