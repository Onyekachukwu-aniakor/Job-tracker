// client/design/Cover Letters.dc.html: GET /api/jobs?cover_letter=with|missing,
// GET /api/jobs/:id (full letter), PATCH /api/jobs/:id { cover_letter }.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CloudUpload, Copy, FileText, Pencil, Search } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useFeatures, useJob, useJobs, useUpdateJob } from '@/hooks/api';
import { useDebounced, useIsWide } from '@/hooks/use-utils';
import { getErrorMessage } from '@/lib/api';
import { daysFromToday, formatDate, timeAgo } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Avatar, EmptyState, PageHeader, PaginationBar, RowSkeletons, Spinner } from '@/components/common';
import { StatusLabel } from '@/components/status';
import { CoverLetterFile } from '@/components/cover-letter-file';

type Filter = 'all' | 'with' | 'missing';

function LetterView({ jobId, inSheet }: { jobId: string; inSheet?: boolean }) {
  const { data: job, isPending } = useJob(jobId);
  const update = useUpdateJob();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => {
    setEditing(false);
    setText(job?.cover_letter ?? '');
  }, [job?.id, job?.cover_letter]);

  if (isPending || !job) return <Skeleton className="h-96 rounded-4xl bg-surface" />;
  const Title = inSheet ? SheetTitle : 'h2';
  const Desc = inSheet ? SheetDescription : 'p';

  return (
    <div className="flex flex-col gap-4 rounded-4xl bg-surface p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <Avatar name={job.company.company_name} single size="lg" />
        <div className="flex min-w-0 flex-1 flex-col">
          <Title className="truncate font-heading text-xl font-normal">{job.job_title}</Title>
          <Desc className="truncate text-[13px] text-sand-700">
            {job.company.company_name} · updated {timeAgo(job.updated_at)}
          </Desc>
        </div>
      </div>
      {editing ? (
        <>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-80 bg-cream" autoFocus aria-label="Cover letter" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => (setEditing(false), setText(job.cover_letter ?? ''))}>
              Cancel
            </Button>
            <Button
              disabled={update.isPending}
              onClick={() =>
                update.mutate(
                  { id: job.id, cover_letter: text.trim() || null },
                  {
                    onSuccess: () => {
                      setEditing(false);
                      toast.success('Cover letter saved');
                    },
                    onError: (err) => toast.error(getErrorMessage(err)),
                  },
                )
              }
            >
              {update.isPending && <Spinner />} Save letter
            </Button>
          </div>
        </>
      ) : job.cover_letter ? (
        <>
          <article className="max-h-[60vh] overflow-y-auto rounded-3xl bg-sand-100 p-6 text-[15px] leading-relaxed whitespace-pre-line shadow-soft-sm">
            {job.cover_letter}
          </article>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="dark"
              onClick={() => {
                navigator.clipboard?.writeText(job.cover_letter ?? '');
                toast.success('Copied to clipboard');
              }}
            >
              <Copy strokeWidth={2.75} /> Copy
            </Button>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil strokeWidth={2.75} /> Edit
            </Button>
            <Button asChild variant="ghost">
              <Link to={`/jobs/${job.id}`}>Open job</Link>
            </Button>
          </div>
        </>
      ) : (
        <EmptyState
          icon={FileText}
          title="No letter yet"
          description="Paste the cover letter you sent for this job, or upload the file below."
          action={<Button onClick={() => setEditing(true)}>Add cover letter</Button>}
          className="bg-cream"
        />
      )}
      <CoverLetterFile jobId={job.id} fileName={job.cover_letter_file_name} hasFile={job.has_cover_letter_file} />
    </div>
  );
}

export default function CoverLettersPage() {
  const uploadsOn = useFeatures().data?.cover_letter_files === true;
  const isWide = useIsWide();
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const search = useDebounced(searchText.trim(), 300);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isPending } = useJobs({
    page,
    limit: 25,
    search,
    cover_letter: filter === 'all' ? undefined : filter,
    sort: 'updated_at',
    order: 'desc',
  });
  const { data: withData } = useJobs({ cover_letter: 'with', limit: 10 });
  const { data: missingSaved } = useJobs({ cover_letter: 'missing', status: 'Saved', sort: 'deadline', order: 'asc', limit: 50 });

  const rows = data?.data ?? [];
  const withCount = withData?.pagination.total ?? 0;
  const dueSoonMissing = (missingSaved?.data ?? []).filter((j) => j.deadline && daysFromToday(j.deadline) >= 0 && daysFromToday(j.deadline) < 7).length;

  useEffect(() => {
    if (isWide && rows.length && !rows.some((r) => r.id === selectedId)) setSelectedId(rows[0].id);
  }, [isWide, rows, selectedId]);

  return (
    <div className={cn('grid gap-6', isWide && rows.length > 0 && 'xl:grid-cols-[minmax(0,1fr)_440px]')}>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHeader title="Cover letters" count={withCount} />

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1 rounded-4xl bg-terracotta p-5 text-cream">
            <span className="font-heading text-4xl leading-none">{withCount}</span>
            <span className="text-sm">jobs have a cover letter</span>
          </div>
          <div className="flex flex-col gap-1 rounded-4xl bg-surface p-5">
            <span className="font-heading text-4xl leading-none">{dueSoonMissing}</span>
            <span className="text-sm text-sand-800">saved jobs due soon still need one</span>
          </div>
          <div
            className={cn(
              'flex items-center gap-3 rounded-4xl border-2 border-dashed border-sand-400 p-5',
              !uploadsOn && 'opacity-80',
            )}
          >
            <CloudUpload className="size-6 shrink-0 text-terracotta-700" strokeWidth={2.75} />
            <span className="text-[13px] text-sand-800">
              {uploadsOn
                ? 'Open a job to attach the PDF or DOCX you sent, up to 7 MB, from your computer or phone.'
                : 'File uploads aren’t set up on this server yet. Pasted letter text works everywhere.'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-full bg-surface p-1">
            {(
              [
                ['all', 'All jobs'],
                ['with', 'With letter'],
                ['missing', 'Missing'],
              ] as [Filter, string][]
            ).map(([f, l]) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setFilter(f);
                  setPage(1);
                }}
                className={cn(
                  'cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold',
                  filter === f ? 'bg-cream shadow-soft-sm' : 'hover:bg-sand-300/50',
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <label className="relative ml-auto flex w-full items-center sm:w-72">
            <Search className="pointer-events-none absolute left-4 size-4 text-sand-700" strokeWidth={2.75} />
            <Input
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setPage(1);
              }}
              placeholder="Search jobs or letter text"
              className="h-10 bg-transparent pl-11"
              aria-label="Search cover letters"
            />
          </label>
        </div>

        {isPending ? (
          <RowSkeletons rows={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={filter === 'missing' ? 'Every job has a letter' : 'No cover letters yet'}
            description={filter === 'missing' ? 'Nice work.' : 'Paste a cover letter on any job to see it here.'}
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((j) => {
              const has = j.has_cover_letter_text || j.has_cover_letter_file;
              const selected = isWide && j.id === selectedId;
              return (
                <li key={j.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(j.id)}
                    className={cn(
                      'flex w-full cursor-pointer items-start gap-3 rounded-3xl p-3 pr-4 text-left transition-colors',
                      selected ? 'bg-surface ring-2 ring-terracotta ring-inset' : 'bg-surface/60 hover:bg-surface',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-full',
                        has ? 'bg-sage text-cream' : 'border-2 border-dashed border-sand-400 text-sand-600',
                      )}
                    >
                      <FileText className="size-4" strokeWidth={2.75} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="truncate font-bold">{j.job_title}</span>
                        <StatusLabel status={j.applied_status} className="text-xs" />
                      </span>
                      <span className="truncate text-[12.5px] text-sand-700">
                        {j.company_name}
                        {j.applied_status === 'Saved' && j.deadline && ` · due ${formatDate(j.deadline)}`}
                      </span>
                      {j.cover_letter_excerpt ? (
                        <span className="line-clamp-2 text-[13px] text-sand-800">{j.cover_letter_excerpt}</span>
                      ) : j.has_cover_letter_file ? (
                        <span className="text-[13px] text-sand-800">File attached (PDF or DOCX)</span>
                      ) : (
                        <span className="text-[13px] font-semibold text-terracotta-700">No cover letter yet</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
            {data && <PaginationBar pagination={data.pagination} onPageChange={setPage} />}
          </ul>
        )}
      </div>

      {isWide && selectedId && (
        <aside className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] self-start overflow-y-auto rounded-4xl xl:block">
          <LetterView jobId={selectedId} />
        </aside>
      )}
      {!isWide && (
        <Sheet open={!!selectedId} onOpenChange={(o) => !o && setSelectedId(null)}>
          <SheetContent side="right" className="w-full overflow-y-auto border-none bg-cream p-3 sm:max-w-lg">
            {selectedId && <LetterView jobId={selectedId} inSheet />}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
