// client/design/Dashboard.dc.html: GET /api/dashboard + GET /api/auth/me
import { Link } from 'react-router';
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarClock,
  CalendarHeart,
  Clock3,
  Plus,
  Video,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDashboard, useMe } from '@/hooks/api';
import { JOB_STATUSES, STATUS_STYLES, type JobStatus } from '@/lib/constants';
import {
  daysFromToday,
  firstName,
  formatDate,
  formatDuration,
  formatSalary,
  formatTime,
  greeting,
  relativeDay,
  timeAgo,
} from '@/lib/format';
import type { DashboardJob } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, DateCircle, EmptyState, SectionTitle } from '@/components/common';
import { StatusBadge } from '@/components/status';

function StatCard({
  label,
  value,
  extra,
  to,
  tone = 'surface',
}: {
  label: string;
  value: number;
  extra?: React.ReactNode;
  to: string;
  tone?: 'accent' | 'surface' | 'sage';
}) {
  return (
    <Link
      to={to}
      className={cn(
        'group relative flex min-h-36 flex-col justify-between gap-4 overflow-hidden rounded-4xl p-5 transition-transform hover:-translate-y-0.5 sm:p-6',
        tone === 'accent' && 'bg-terracotta text-cream',
        tone === 'surface' && 'bg-surface',
        tone === 'sage' && 'bg-sage-200',
      )}
    >
      {tone === 'accent' && <span className="absolute -top-12 -right-10 size-36 rounded-full bg-terracotta-500" />}
      <span className={cn('relative flex items-center text-sm font-semibold', tone !== 'accent' && 'text-sand-800')}>
        {label}
        <ArrowUpRight className="ml-auto size-4 opacity-0 transition-opacity group-hover:opacity-100" strokeWidth={2.75} />
      </span>
      <span className="relative flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={cn('font-heading text-5xl leading-none sm:text-[56px]', tone === 'sage' && 'text-sage-800')}>
          {value}
        </span>
        {extra}
      </span>
    </Link>
  );
}

function UpcomingList({
  title,
  items,
  dateKey,
  tone,
  emptyText,
}: {
  title: string;
  items: DashboardJob[];
  dateKey: 'deadline' | 'planned_apply_date';
  tone: 'terracotta' | 'sage';
  emptyText: string;
}) {
  return (
    <section
      className={cn('flex flex-col gap-4 rounded-4xl p-5 sm:p-6', tone === 'terracotta' ? 'bg-surface' : 'bg-sage-100')}
    >
      <div className="flex items-baseline gap-3">
        <h2 className="text-[22px]">{title}</h2>
        <span
          className={cn(
            'ml-auto rounded-full px-2.5 py-0.5 text-xs font-bold',
            tone === 'terracotta' ? 'bg-terracotta-100 text-terracotta-800' : 'bg-sage-200 text-sage-800',
          )}
        >
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="rounded-3xl bg-background/60 px-5 py-6 text-center text-sm text-sand-700">{emptyText}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((job) => {
            const date = job[dateKey]!;
            const soon = daysFromToday(date) <= 1;
            return (
              <li key={job.id}>
                <Link
                  to={`/jobs/${job.id}`}
                  className="flex items-center gap-3.5 rounded-full bg-background py-2 pr-5 pl-2 transition-shadow hover:shadow-soft-md"
                >
                  <DateCircle
                    date={date}
                    tone={tone === 'terracotta' ? (soon ? 'solid' : 'soft') : soon ? 'sage' : 'sage-soft'}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-sm font-bold">{job.job_title}</span>
                    <span className="truncate text-[13px] text-sand-700">
                      {job.company_name}
                      {job.location && ` · ${job.location}`}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 text-[13px]',
                      soon
                        ? cn('font-bold', tone === 'terracotta' ? 'text-terracotta-700' : 'text-sage-800')
                        : 'text-sand-700',
                    )}
                  >
                    {relativeDay(date)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <Skeleton className="h-20 w-2/3 rounded-3xl bg-surface" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-36 rounded-4xl bg-surface" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-4xl bg-surface" />
        <Skeleton className="h-72 rounded-4xl bg-surface" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data: user } = useMe();
  const { data, isPending, isError, refetch } = useDashboard();

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  if (isPending) return <DashboardSkeleton />;
  if (isError || !data)
    return (
      <EmptyState
        icon={BriefcaseBusiness}
        title="Couldn’t load your dashboard"
        description="Check your connection and try again."
        action={<Button onClick={() => refetch()}>Try again</Button>}
      />
    );

  const s = data.summary;
  const pipeline: { status: JobStatus; count: number }[] = [
    { status: 'Saved', count: s.saved },
    { status: 'Applied', count: s.applied },
    { status: 'Interviewing', count: s.interviewing },
    { status: 'Offer', count: s.offers },
    { status: 'Rejected', count: s.rejected },
    { status: 'Withdrawn', count: s.withdrawn },
  ];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end gap-4">
        <div className="flex flex-1 basis-72 flex-col gap-1.5">
          <span className="text-[13px] font-bold tracking-[0.06em] text-sand-700 uppercase">{today}</span>
          <h1 className="text-[34px] leading-[1.05] sm:text-[42px]">
            {greeting()}, {firstName(user?.name)}
          </h1>
          {s.total > 0 && (
            <p className="max-w-xl text-[15px] text-sand-700">
              {s.total_applied} application{s.total_applied === 1 ? '' : 's'} in motion
              {s.interviewing > 0 && `, ${s.interviewing} interviewing`}
              {s.offers > 0 && ` and ${s.offers} offer${s.offers === 1 ? '' : 's'} on the table`}.
              {s.deadlines_coming_soon > 0 &&
                ` ${s.deadlines_coming_soon} deadline${s.deadlines_coming_soon === 1 ? '' : 's'} this week.`}
            </p>
          )}
        </div>
      </header>

      {s.total === 0 ? (
        <section className="relative overflow-hidden rounded-4xl bg-ink p-8 text-cream sm:p-10">
          <span className="absolute -top-20 -right-16 size-72 rounded-full bg-terracotta" />
          <span className="absolute -bottom-24 right-40 size-48 rounded-full bg-sage/70" />
          <div className="relative flex max-w-lg flex-col gap-4">
            <h2 className="text-4xl">Let’s track your first job</h2>
            <p className="text-sand-300">
              Save a role you’re eyeing or one you’ve already applied to. Deadlines, interviews and offers will show up
              here.
            </p>
            <Button asChild size="lg" className="self-start">
              <Link to="/jobs/new">
                <Plus strokeWidth={2.75} /> Add your first job
              </Link>
            </Button>
          </div>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[1.25fr_1fr_1fr_1fr]">
            <StatCard
              label="Total applied"
              value={s.total_applied}
              to="/jobs"
              tone="accent"
              extra={
                s.applied_this_week > 0 && (
                  <span className="rounded-full bg-terracotta-600 px-2.5 py-0.5 text-xs font-semibold">
                    +{s.applied_this_week} this week
                  </span>
                )
              }
            />
            <StatCard label="Interviewing" value={s.interviewing} to="/jobs/status/interviewing" />
            <StatCard label="Offers" value={s.offers} to="/jobs/status/offer" tone="sage" />
            <StatCard
              label="Deadlines soon"
              value={s.deadlines_coming_soon}
              to="/jobs/status/saved"
              extra={<span className="text-[13px] text-sand-700">next 7 days</span>}
            />
          </section>

          <section className="flex flex-col gap-3.5">
            <SectionTitle aside={<span className="text-[13px] text-sand-700">{s.total} jobs tracked</span>}>
              Pipeline
            </SectionTitle>
            <div className="flex h-5 gap-1" role="img" aria-label="Jobs by status">
              {pipeline
                .filter((p) => p.count > 0)
                .map((p) => (
                  <Link
                    key={p.status}
                    to={`/jobs/status/${STATUS_STYLES[p.status].path}`}
                    style={{ flexGrow: p.count }}
                    title={`${p.status}: ${p.count}`}
                    className={cn('min-w-3 rounded-full transition-opacity hover:opacity-80', STATUS_STYLES[p.status].bar)}
                  />
                ))}
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
              {JOB_STATUSES.map((status) => (
                <Link
                  key={status}
                  to={`/jobs/status/${STATUS_STYLES[status].path}`}
                  className="flex items-center gap-2 hover:underline"
                >
                  <span className={cn('size-2.5 rounded-full', STATUS_STYLES[status].bar)} />
                  {status} <b>{pipeline.find((p) => p.status === status)?.count ?? 0}</b>
                </Link>
              ))}
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <UpcomingList
              title="Deadlines this week"
              items={data.upcomingDeadlines}
              dateKey="deadline"
              tone="terracotta"
              emptyText="No saved jobs with a deadline in the next 7 days."
            />
            <UpcomingList
              title="Planned to apply"
              items={data.upcomingPlannedApplications}
              dateKey="planned_apply_date"
              tone="sage"
              emptyText="Nothing planned for the next 7 days."
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <section className="relative flex flex-col gap-4 overflow-hidden rounded-4xl bg-ink p-5 text-cream sm:p-6">
              <span className="absolute -top-16 -right-12 size-44 rounded-full bg-terracotta/90" />
              <div className="relative flex items-center gap-2">
                <CalendarHeart className="size-5" strokeWidth={2.75} />
                <h2 className="text-[22px]">Upcoming interviews</h2>
              </div>
              {data.upcomingInterviews.length === 0 ? (
                <p className="relative text-sm text-sand-300">
                  No interviews scheduled. Add one from a job’s Interviews tab.
                </p>
              ) : (
                <ul className="relative flex flex-col gap-2">
                  {data.upcomingInterviews.map((i) => (
                    <li key={i.id}>
                      <Link
                        to={`/jobs/${i.job_id}?tab=interviews`}
                        className="flex items-center gap-3 rounded-3xl bg-sand-800/80 p-2.5 pr-4 transition-colors hover:bg-sand-800"
                      >
                        <DateCircle date={i.interview_date} tone="dark" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-bold">{i.title || i.interview_type || 'Interview'}</span>
                          <span className="truncate text-xs text-sand-300">
                            {i.company_name} · {i.job_title}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end text-xs text-sand-300">
                          <span className="flex items-center gap-1 font-semibold text-cream">
                            <Clock3 className="size-3" strokeWidth={2.75} />
                            {formatTime(i.interview_date)}
                          </span>
                          {i.format && (
                            <span className="flex items-center gap-1">
                              <Video className="size-3" strokeWidth={2.75} />
                              {i.format}
                              {i.duration_minutes ? ` · ${formatDuration(i.duration_minutes)}` : ''}
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="flex min-w-0 flex-col gap-3">
              <SectionTitle
                aside={
                  <Link to="/jobs?sort=updated_at" className="flex items-center gap-1 font-bold text-terracotta-700 hover:underline">
                    View all jobs <ArrowRight className="size-4" strokeWidth={2.75} />
                  </Link>
                }
              >
                Recently updated
              </SectionTitle>
              <ul className="flex flex-col gap-1">
                {data.recentlyUpdated.map((job, i) => (
                  <li key={job.id}>
                    <Link
                      to={`/jobs/${job.id}`}
                      className={cn(
                        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-full py-2 pr-5 pl-2 transition-colors hover:bg-surface sm:grid-cols-[minmax(0,1fr)_120px_110px_auto]',
                        i % 2 === 0 && 'bg-surface/60',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Avatar name={job.company_name} single />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-bold">{job.job_title}</span>
                          <span className="truncate text-xs text-sand-700">{job.company_name}</span>
                        </span>
                      </span>
                      <StatusBadge status={job.applied_status} className="justify-self-start" />
                      <span className="hidden text-[13px] text-sand-800 sm:block">
                        {formatSalary(job.salary_min, job.salary_max, job.salary_period)}
                      </span>
                      <span className="hidden items-center gap-1 text-xs text-sand-700 sm:flex">
                        <CalendarClock className="size-3.5" strokeWidth={2.75} />
                        {job.applied_date ? formatDate(job.applied_date) : timeAgo(job.updated_at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
