// client/design/All Jobs v2.dc.html: GET /api/jobs (paginated, search, filters,
// sort), GET /api/jobs/stats (tab counts), GET /api/jobs/:id (side panel).
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, BriefcaseBusiness, ListFilter, Plus, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useJobs, useJobStats } from '@/hooks/api';
import { useDebounced, useIsWide } from '@/hooks/use-utils';
import {
  JOB_SOURCES,
  JOB_STATUSES,
  JOB_TYPES,
  PAGE_SIZES,
  STATUS_STYLES,
  WORK_ARRANGEMENTS,
  label,
  type JobStatus,
} from '@/lib/constants';
import type { JobListParams } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState, Field, PageHeader, PaginationBar, RowSkeletons } from '@/components/common';
import { JobListHeader, JobPreviewPanel, JobRow } from './job-components';

export const SORT_OPTIONS: { value: NonNullable<JobListParams['sort']>; label: string }[] = [
  { value: 'updated_at', label: 'Last updated' },
  { value: 'created_at', label: 'Date added' },
  { value: 'deadline', label: 'Deadline' },
  { value: 'planned_apply_date', label: 'Planned apply' },
  { value: 'applied_date', label: 'Applied date' },
  { value: 'job_title', label: 'Job title' },
  { value: 'company_name', label: 'Company' },
  { value: 'applied_status', label: 'Status' },
];

const ALL = '__all';

/** Status tabs with counts (pill segmented control). */
export function StatusTabs({
  counts,
  active,
  onChange,
}: {
  counts?: Record<string, number>;
  active?: JobStatus;
  onChange: (status: JobStatus | undefined) => void;
}) {
  const tabs: (JobStatus | undefined)[] = [undefined, ...JOB_STATUSES];
  return (
    <div className="scrollbar-none -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <div className="flex w-max gap-1 rounded-full bg-surface p-1">
        {tabs.map((s) => {
          const isActive = s === active;
          return (
            <button
              key={s ?? 'all'}
              type="button"
              onClick={() => onChange(s)}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors',
                isActive ? 'bg-cream shadow-soft-sm' : 'hover:bg-sand-300/50',
              )}
            >
              <span className={cn('size-2 rounded-full', s ? STATUS_STYLES[s].dot : 'bg-ink')} />
              {s ?? 'All'}
              {counts && <span className="font-normal text-sand-700">{counts[s ?? 'All'] ?? 0}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function AllJobsPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const isWide = useIsWide();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // URL is the source of truth for list state (shareable, survives refresh/back).
  const status = (params.get('status') as JobStatus) || undefined;
  const source = params.get('source') || undefined;
  const type = params.get('type') || undefined;
  const setup = params.get('setup') || undefined;
  const sort = (params.get('sort') as JobListParams['sort']) || 'updated_at';
  const order = (params.get('order') as 'asc' | 'desc') || (['deadline', 'planned_apply_date', 'job_title', 'company_name'].includes(sort) ? 'asc' : 'desc');
  const page = Number(params.get('page')) || 1;
  const limitParam = Number(params.get('limit'));
  const limit = (PAGE_SIZES as readonly number[]).includes(limitParam) ? limitParam : 10;

  const [searchText, setSearchText] = useState(params.get('q') ?? '');
  const search = useDebounced(searchText.trim(), 300);

  const update = (patch: Record<string, string | undefined>, resetPage = true) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || v === '') next.delete(k);
          else next.set(k, v);
        }
        if (resetPage && !('page' in patch)) next.delete('page');
        return next;
      },
      { replace: true },
    );

  useEffect(() => {
    if (search !== (params.get('q') ?? '')) update({ q: search || undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data: stats } = useJobStats();
  const { data, isPending, isFetching, isError, refetch } = useJobs({
    page,
    limit,
    search,
    status,
    job_source: source as JobListParams['job_source'],
    job_type: type as JobListParams['job_type'],
    work_arrangement: setup as JobListParams['work_arrangement'],
    sort,
    order,
  });

  const rows = data?.data ?? [];
  // On wide screens, keep a job selected in the side panel.
  useEffect(() => {
    if (!isWide) return;
    if (rows.length && !rows.some((r) => r.id === selectedId)) setSelectedId(rows[0].id);
    if (!rows.length) setSelectedId(null);
  }, [isWide, rows, selectedId]);

  const activeFilters = [
    source && { key: 'source', text: `Source: ${label(source)}` },
    type && { key: 'type', text: `Type: ${type}` },
    setup && { key: 'setup', text: `Setup: ${label(setup)}` },
  ].filter(Boolean) as { key: string; text: string }[];
  const filtering = !!(search || status || activeFilters.length);

  return (
    <div className={cn('grid gap-6', isWide && rows.length > 0 && 'xl:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_420px]')}>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHeader
          title="All jobs"
          count={stats?.counts.All}
          actions={
            <Button asChild className="md:hidden">
              <Link to="/jobs/new">
                <Plus strokeWidth={2.75} /> Add job
              </Link>
            </Button>
          }
        />

        <StatusTabs counts={stats?.counts} active={status} onChange={(s) => update({ status: s })} />

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex min-w-0 flex-1 basis-64 items-center">
            <Search className="pointer-events-none absolute left-4 size-4 text-sand-700" strokeWidth={2.75} />
            <Input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search roles, companies, notes, contacts"
              className="bg-transparent pl-11"
              aria-label="Search jobs"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="absolute right-2 grid size-8 cursor-pointer place-items-center rounded-full hover:bg-surface"
                aria-label="Clear search"
              >
                <X className="size-4" strokeWidth={2.75} />
              </button>
            )}
          </label>

          {activeFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => update({ [f.key]: undefined })}
              className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-terracotta-100 px-4 text-[13px] font-semibold text-terracotta-800 hover:bg-terracotta-200"
            >
              {f.text}
              <X className="size-3.5" strokeWidth={2.75} />
            </button>
          ))}

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="h-11 border-dashed font-sans font-semibold">
                <ListFilter strokeWidth={2.75} /> Filter
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="flex w-72 flex-col gap-3 rounded-3xl bg-popover p-4">
              <Field label="Source">
                <Select value={source ?? ALL} onValueChange={(v) => update({ source: v === ALL ? undefined : v })}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Any source</SelectItem>
                    {JOB_SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {label(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Job type">
                <Select value={type ?? ALL} onValueChange={(v) => update({ type: v === ALL ? undefined : v })}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Any type</SelectItem>
                    {JOB_TYPES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Work setup">
                <Select value={setup ?? ALL} onValueChange={(v) => update({ setup: v === ALL ? undefined : v })}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Any setup</SelectItem>
                    {WORK_ARRANGEMENTS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {label(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </PopoverContent>
          </Popover>

          <div className="flex items-center gap-1">
            <Select value={sort} onValueChange={(v) => update({ sort: v, order: undefined })}>
              <SelectTrigger className="h-11 border-none bg-transparent font-semibold hover:bg-surface" aria-label="Sort by">
                <span className="font-normal text-sand-800">Sort</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {SORT_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="icon"
              className="text-ink"
              onClick={() => update({ order: order === 'asc' ? 'desc' : 'asc' })}
              aria-label={order === 'asc' ? 'Ascending, switch to descending' : 'Descending, switch to ascending'}
            >
              {order === 'asc' ? <ArrowUpNarrowWide strokeWidth={2.75} /> : <ArrowDownWideNarrow strokeWidth={2.75} />}
            </Button>
          </div>
        </div>

        <div className={cn('flex flex-col gap-1 transition-opacity', isFetching && !isPending && 'opacity-60')}>
          {isPending ? (
            <RowSkeletons rows={8} />
          ) : isError ? (
            <EmptyState
              icon={BriefcaseBusiness}
              title="Couldn’t load jobs"
              action={<Button onClick={() => refetch()}>Try again</Button>}
            />
          ) : rows.length === 0 ? (
            filtering ? (
              <EmptyState
                icon={Search}
                title="No jobs match"
                description="Try a different search or clear the filters."
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearchText('');
                      setParams({}, { replace: true });
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={BriefcaseBusiness}
                title="No jobs yet"
                description="Add a role you’re eyeing or one you’ve applied to."
                action={
                  <Button asChild>
                    <Link to="/jobs/new">
                      <Plus strokeWidth={2.75} /> Add job
                    </Link>
                  </Button>
                }
              />
            )
          ) : (
            <>
              <JobListHeader />
              {rows.map((job) => (
                <JobRow
                  key={job.id}
                  job={job}
                  href={`/jobs/${job.id}`}
                  selected={isWide && job.id === selectedId}
                  onSelect={isWide ? () => setSelectedId(job.id) : () => navigate(`/jobs/${job.id}`)}
                />
              ))}
              {data && (
                <PaginationBar
                  pagination={data.pagination}
                  onPageChange={(p) => update({ page: String(p) }, false)}
                  onLimitChange={(l) => update({ limit: String(l) })}
                />
              )}
            </>
          )}
        </div>
      </div>

      {isWide && selectedId && (
        <aside className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] self-start overflow-y-auto rounded-4xl xl:block">
          <JobPreviewPanel jobId={selectedId} />
        </aside>
      )}
    </div>
  );
}
