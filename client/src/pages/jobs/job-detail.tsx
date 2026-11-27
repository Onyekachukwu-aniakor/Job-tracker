// client/design/Notes.dc.html (job detail with tabs): GET /api/jobs/:id,
// PATCH/DELETE /api/jobs/:id, notes, interviews and contacts endpoints.
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  CalendarPlus,
  ChevronDown,
  Clock3,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  MoreHorizontal,
  NotebookPen,
  Pencil,
  Phone,
  Trash2,
  UserPlus,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useCreateNote, useDeleteContact, useDeleteInterview, useDeleteJob, useDeleteNote, useJob, useUpdateJob, useUpdateNote } from '@/hooks/api';
import { getErrorMessage } from '@/lib/api';
import { JOB_STATUSES, label, type JobStatus } from '@/lib/constants';
import { formatDate, formatDateTime, formatDuration, formatLongDate, formatSalary, prettyUrl, relativeDay, timeAgo, todayISO } from '@/lib/format';
import type { Contact, Interview, JobDetail, Note } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, EmptyState, InfoTile, Kicker, Spinner } from '@/components/common';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { CoverLetterFile } from '@/components/cover-letter-file';
import { StatusBadge, StatusDot } from '@/components/status';
import { InterviewDialog } from '@/components/forms/interview-dialog';
import { ContactDialog } from '@/components/forms/contact-dialog';
import { NextInterviewCard, StatusTrack } from './job-components';

const TABS = ['overview', 'interviews', 'notes', 'contacts', 'cover-letter'] as const;
type Tab = (typeof TABS)[number];

const tabTrigger =
  'h-auto flex-none cursor-pointer gap-2 rounded-full border-none px-4 py-2 text-[13px] font-semibold data-[state=active]:bg-cream data-[state=active]:shadow-soft-sm';

function StatusMenu({ job }: { job: JobDetail }) {
  const update = useUpdateJob();
  const change = (status: JobStatus) => {
    if (status === job.applied_status) return;
    update.mutate(
      {
        id: job.id,
        applied_status: status,
        ...(status !== 'Saved' && !job.applied_date ? { applied_date: todayISO() } : {}),
      },
      {
        onSuccess: () => toast.success(`Moved to ${status}`),
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" className="bg-cream font-sans font-semibold" disabled={update.isPending}>
          {update.isPending ? <Spinner /> : <StatusDot status={job.applied_status} />}
          {job.applied_status}
          <ChevronDown strokeWidth={2.75} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="rounded-3xl p-1.5">
        {JOB_STATUSES.map((s) => (
          <DropdownMenuItem key={s} onSelect={() => change(s)} className="rounded-full px-3 py-2 font-semibold">
            <StatusDot status={s} /> {s}
            {s === job.applied_status && <span className="ml-auto text-xs text-sand-700">current</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function OverviewTab({ job }: { job: JobDetail }) {
  const s = job.applied_status;
  const tiles: [string, string][] = [
    ['Salary', formatSalary(job.salary_min, job.salary_max, job.salary_period)],
    [s === 'Saved' ? 'Planned apply' : 'Applied', formatDate(s === 'Saved' ? job.planned_apply_date : job.applied_date, { year: 'numeric' })],
    ['Deadline', job.deadline ? `${formatDate(job.deadline)}${s === 'Saved' ? ` · ${relativeDay(job.deadline)}` : ''}` : '—'],
    ['Source', label(job.job_source) || '—'],
    ['Location', [job.location, label(job.work_arrangement)].filter(Boolean).join(' · ') || '—'],
    ['Job type', job.job_type ?? '—'],
  ];
  if (s === 'Offer') tiles.push(['Respond by', job.offer_respond_by ? `${formatLongDate(job.offer_respond_by)} · ${relativeDay(job.offer_respond_by)}` : '—']);
  if (s === 'Rejected') tiles.push(['Stage reached', job.rejection_stage ?? '—']);
  if (s === 'Withdrawn') tiles.push(['Reason', job.withdrawal_reason ?? '—']);
  if (s === 'Rejected' || s === 'Withdrawn') tiles.push([s === 'Rejected' ? 'Closed' : 'Withdrew', formatDate(job.status_changed_at)]);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        {tiles.map(([l, v]) => (
          <InfoTile key={l} label={l} value={v} className="bg-surface" />
        ))}
      </div>
      {job.job_url && (
        <a
          href={job.job_url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 rounded-full bg-surface py-2 pr-5 pl-2 text-sm hover:bg-sand-300/50"
        >
          <span className="grid size-9 place-items-center rounded-full bg-cream">
            <ExternalLink className="size-4" strokeWidth={2.75} />
          </span>
          <span className="truncate font-semibold">{prettyUrl(job.job_url)}</span>
          <span className="ml-auto shrink-0 text-xs text-sand-700">Open posting</span>
        </a>
      )}
      <section className="flex flex-col gap-2 rounded-4xl bg-surface p-5 sm:p-6">
        <Kicker>Job description</Kicker>
        {job.job_description ? (
          <p className="text-[15px] leading-relaxed whitespace-pre-line">{job.job_description}</p>
        ) : (
          <p className="text-sm text-sand-700">
            No description saved.{' '}
            <Link to={`/jobs/${job.id}/edit`} className="font-bold text-terracotta-700 hover:underline">
              Paste it in
            </Link>{' '}
            so you keep it after the listing comes down.
          </p>
        )}
      </section>
      {job.company.about && (
        <section className="flex flex-col gap-2 rounded-4xl bg-surface p-5 sm:p-6">
          <Kicker>About {job.company.company_name}</Kicker>
          <p className="text-[15px] leading-relaxed whitespace-pre-line">{job.company.about}</p>
        </section>
      )}
    </div>
  );
}

function InterviewsTab({ job }: { job: JobDetail }) {
  const [editing, setEditing] = useState<Interview | null>(null);
  const [open, setOpen] = useState(false);
  const del = useDeleteInterview();
  const now = Date.now();
  const outcomeTone = { Pending: 'bg-sand-200 text-sand-800', Passed: 'bg-sage-100 text-sage-800', Failed: 'bg-terracotta-100 text-terracotta-800' };

  return (
    <div className="flex flex-col gap-3">
      <Button
        className="self-start"
        onClick={() => {
          setEditing(null);
          setOpen(true);
        }}
      >
        <CalendarPlus strokeWidth={2.75} /> Add interview
      </Button>
      {job.interviews.length === 0 ? (
        <EmptyState icon={CalendarPlus} title="No interviews yet" description="Log each round: date, format, length and how it went." />
      ) : (
        <ul className="flex flex-col gap-2">
          {job.interviews.map((i) => {
            const upcoming = new Date(i.interview_date).getTime() >= now;
            return (
              <li key={i.id} className={cn('flex flex-wrap items-center gap-3 rounded-3xl p-3 pr-4 sm:flex-nowrap', upcoming ? 'bg-surface' : 'bg-surface/50')}>
                <span
                  className={cn(
                    'flex size-12 shrink-0 flex-col items-center justify-center rounded-full leading-none',
                    upcoming ? 'bg-terracotta text-cream' : 'bg-cream',
                  )}
                >
                  <b>{new Date(i.interview_date).getDate()}</b>
                  <span className="text-[10px] font-bold">
                    {new Date(i.interview_date).toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}
                  </span>
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate font-bold">{i.title || i.interview_type || 'Interview'}</span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-sand-700">
                    <span className="flex items-center gap-1">
                      <Clock3 className="size-3.5" strokeWidth={2.75} />
                      {formatDateTime(i.interview_date)}
                    </span>
                    {i.format && (
                      <span className="flex items-center gap-1">
                        <Video className="size-3.5" strokeWidth={2.75} />
                        {i.format}
                      </span>
                    )}
                    {i.duration_minutes && <span>{formatDuration(i.duration_minutes)}</span>}
                    {i.title && i.interview_type && <span>{i.interview_type}</span>}
                  </span>
                </div>
                <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', outcomeTone[i.outcome])}>{i.outcome}</span>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-ink"
                    aria-label="Edit interview"
                    onClick={() => {
                      setEditing(i);
                      setOpen(true);
                    }}
                  >
                    <Pencil strokeWidth={2.75} />
                  </Button>
                  <ConfirmDialog
                    title="Delete this interview?"
                    description="This can’t be undone."
                    onConfirm={() =>
                      del.mutate(i.id, {
                        onSuccess: () => toast.success('Interview deleted'),
                        onError: (err) => toast.error(getErrorMessage(err)),
                      })
                    }
                    trigger={
                      <Button variant="ghost" size="icon-sm" className="text-ink" aria-label="Delete interview">
                        <Trash2 strokeWidth={2.75} />
                      </Button>
                    }
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <InterviewDialog open={open} onOpenChange={setOpen} jobId={job.id} interview={editing} />
    </div>
  );
}

function NoteItem({ note, highlight }: { note: Note; highlight: boolean }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.note);
  const update = useUpdateNote();
  const del = useDeleteNote();

  return (
    <li className={cn('flex gap-3 rounded-3xl p-4', highlight ? 'bg-terracotta-100' : 'bg-surface')}>
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', highlight ? 'bg-terracotta text-cream' : 'bg-cream')}>
        <NotebookPen className="size-4" strokeWidth={2.75} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {editing ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              update.mutate(
                { id: note.id, note: text.trim() },
                {
                  onSuccess: () => {
                    setEditing(false);
                    toast.success('Note updated');
                  },
                  onError: (err) => toast.error(getErrorMessage(err)),
                },
              );
            }}
          >
            <Textarea value={text} onChange={(e) => setText(e.target.value)} autoFocus aria-label="Edit note" />
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => (setEditing(false), setText(note.note))}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={update.isPending}>
                {update.isPending && <Spinner />} Save
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-[15px] leading-relaxed whitespace-pre-line">{note.note}</p>
        )}
        <span className="text-xs text-sand-700" title={new Date(note.created_at).toLocaleString()}>
          {timeAgo(note.created_at)}
        </span>
      </div>
      {!editing && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="text-ink" aria-label="Note actions">
              <MoreHorizontal strokeWidth={2.75} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-3xl p-1.5">
            <DropdownMenuItem className="rounded-full px-3 py-2" onSelect={() => setEditing(true)}>
              <Pencil strokeWidth={2.75} /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              className="rounded-full px-3 py-2"
              onSelect={() => {
                navigator.clipboard?.writeText(note.note);
                toast.success('Copied');
              }}
            >
              <Copy strokeWidth={2.75} /> Copy
            </DropdownMenuItem>
            <DropdownMenuItem
              className="rounded-full px-3 py-2 text-destructive focus:text-destructive"
              onSelect={() =>
                del.mutate(note.id, {
                  onSuccess: () => toast.success('Note deleted'),
                  onError: (err) => toast.error(getErrorMessage(err)),
                })
              }
            >
              <Trash2 strokeWidth={2.75} /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}

function NotesTab({ job }: { job: JobDetail }) {
  const [text, setText] = useState('');
  const create = useCreateNote();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    create.mutate(
      { jobId: job.id, note: text.trim() },
      {
        onSuccess: () => {
          setText('');
          toast.success('Note added');
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submit} className="flex flex-col gap-2 rounded-4xl bg-surface p-4">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
          }}
          placeholder="Ask Priya whether the platform team owns the docs site too…"
          className="min-h-20 border-none bg-cream"
          aria-label="New note"
        />
        <div className="flex items-center gap-2">
          <span className="text-xs text-sand-700">Saved to this job · visible only to you</span>
          <Button type="submit" size="sm" className="ml-auto" disabled={!text.trim() || create.isPending}>
            {create.isPending && <Spinner />} Add note
          </Button>
        </div>
      </form>
      {job.notes.length === 0 ? (
        <EmptyState icon={NotebookPen} title="No notes yet" description="Recruiter names, referral details, how the call felt." />
      ) : (
        <ul className="flex flex-col gap-2">
          {job.notes.map((n, i) => (
            <NoteItem key={n.id} note={n} highlight={i === 0} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ContactCard({ contact, onEdit, onDelete }: { contact: Contact; onEdit: () => void; onDelete: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-3xl bg-surface p-3 pr-4 sm:flex-nowrap">
      <Avatar name={contact.name} size="lg" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-bold">{contact.name}</span>
        <span className="truncate text-[13px] text-sand-700">
          {[contact.job_title, label(contact.role)].filter(Boolean).join(' · ') || 'Contact'}
        </span>
        {contact.last_contacted && <span className="text-xs text-sand-700">Last contact {formatDate(contact.last_contacted)}</span>}
      </div>
      <div className="flex gap-1">
        {contact.phone && (
          <Button asChild variant="secondary" size="icon-sm" className="bg-cream" aria-label={`Call ${contact.name}`}>
            <a href={`tel:${contact.phone}`}>
              <Phone strokeWidth={2.75} />
            </a>
          </Button>
        )}
        {contact.email && (
          <Button asChild variant="secondary" size="icon-sm" className="bg-cream" aria-label={`Email ${contact.name}`}>
            <a href={`mailto:${contact.email}`}>
              <Mail strokeWidth={2.75} />
            </a>
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" className="text-ink" aria-label="Edit contact" onClick={onEdit}>
          <Pencil strokeWidth={2.75} />
        </Button>
        <ConfirmDialog
          title={`Delete ${contact.name}?`}
          description="This removes the contact from the company and any linked job."
          onConfirm={onDelete}
          trigger={
            <Button variant="ghost" size="icon-sm" className="text-ink" aria-label="Delete contact">
              <Trash2 strokeWidth={2.75} />
            </Button>
          }
        />
      </div>
    </li>
  );
}

function ContactsTab({ job }: { job: JobDetail }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const del = useDeleteContact();
  const linked = job.contacts.filter((c) => c.job_id === job.id);
  const companyWide = job.contacts.filter((c) => c.job_id !== job.id);
  const remove = (c: Contact) =>
    del.mutate(c.id, {
      onSuccess: () => toast.success('Contact deleted'),
      onError: (err) => toast.error(getErrorMessage(err)),
    });

  return (
    <div className="flex flex-col gap-4">
      <Button
        className="self-start"
        onClick={() => {
          setEditing(null);
          setOpen(true);
        }}
      >
        <UserPlus strokeWidth={2.75} /> Add contact
      </Button>
      {job.contacts.length === 0 ? (
        <EmptyState icon={UserPlus} title="No contacts yet" description="Add the recruiter, hiring manager or the person who referred you." />
      ) : (
        <>
          {linked.length > 0 && (
            <div className="flex flex-col gap-2">
              <Kicker>On this job</Kicker>
              <ul className="flex flex-col gap-2">
                {linked.map((c) => (
                  <ContactCard key={c.id} contact={c} onEdit={() => (setEditing(c), setOpen(true))} onDelete={() => remove(c)} />
                ))}
              </ul>
            </div>
          )}
          {companyWide.length > 0 && (
            <div className="flex flex-col gap-2">
              <Kicker>Others at {job.company.company_name}</Kicker>
              <ul className="flex flex-col gap-2">
                {companyWide.map((c) => (
                  <ContactCard key={c.id} contact={c} onEdit={() => (setEditing(c), setOpen(true))} onDelete={() => remove(c)} />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      <ContactDialog
        open={open}
        onOpenChange={setOpen}
        contact={editing ? { ...editing, company_name: job.company.company_name } : null}
        defaultCompany={job.company}
        defaultJobId={job.id}
      />
    </div>
  );
}

function CoverLetterTab({ job }: { job: JobDetail }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(job.cover_letter ?? '');
  const update = useUpdateJob();
  // Start from the current letter: an upload may have filled it since this tab opened.
  const startEditing = () => {
    setText(job.cover_letter ?? '');
    setEditing(true);
  };
  const save = () =>
    update.mutate(
      { id: job.id, cover_letter: text.trim() || null },
      {
        onSuccess: () => {
          setEditing(false);
          toast.success('Cover letter saved');
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );

  return (
    <div className="flex flex-col gap-4">
      {editing ? (
        <div className="flex flex-col gap-2 rounded-4xl bg-surface p-4">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-72 bg-cream" autoFocus aria-label="Cover letter" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => (setEditing(false), setText(job.cover_letter ?? ''))}>
              Cancel
            </Button>
            <Button onClick={save} disabled={update.isPending}>
              {update.isPending && <Spinner />} Save letter
            </Button>
          </div>
        </div>
      ) : job.cover_letter ? (
        <article className="relative rounded-4xl bg-sand-100 p-6 shadow-soft-sm sm:p-8">
          <div className="absolute top-4 right-4 flex gap-1">
            <Button
              variant="secondary"
              size="icon-sm"
              className="bg-surface"
              aria-label="Copy cover letter"
              onClick={() => {
                navigator.clipboard?.writeText(job.cover_letter ?? '');
                toast.success('Copied to clipboard');
              }}
            >
              <Copy strokeWidth={2.75} />
            </Button>
            <Button variant="secondary" size="icon-sm" className="bg-surface" aria-label="Edit cover letter" onClick={startEditing}>
              <Pencil strokeWidth={2.75} />
            </Button>
          </div>
          <p className="pr-20 text-[15px] leading-relaxed whitespace-pre-line">{job.cover_letter}</p>
        </article>
      ) : (
        <EmptyState
          icon={FileText}
          title="No cover letter saved"
          description="Paste the letter you sent so you can see exactly what they read."
          action={<Button onClick={startEditing}>Add cover letter</Button>}
        />
      )}
      <CoverLetterFile jobId={job.id} fileName={job.cover_letter_file_name} hasFile={job.has_cover_letter_file} />
    </div>
  );
}

export default function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Tab) : 'overview';
  const { data: job, isPending, isError } = useJob(id);
  const del = useDeleteJob();

  if (isPending)
    return (
      <div className="flex flex-col gap-5">
        <Skeleton className="h-28 rounded-4xl bg-surface" />
        <Skeleton className="h-12 w-2/3 rounded-full bg-surface" />
        <Skeleton className="h-64 rounded-4xl bg-surface" />
      </div>
    );
  if (isError || !job)
    return (
      <EmptyState
        icon={FileText}
        title="Job not found"
        description="It may have been deleted."
        action={
          <Button asChild>
            <Link to="/jobs">Back to all jobs</Link>
          </Button>
        }
      />
    );

  const onDelete = () =>
    del.mutate(job.id, {
      onSuccess: () => {
        toast.success(`Deleted ${job.job_title}`);
        navigate('/jobs', { replace: true });
      },
      onError: (err) => toast.error(getErrorMessage(err)),
    });

  const peopleOnJob = job.contacts.filter((c) => c.job_id === job.id);

  return (
    <div className="flex flex-col gap-6">
      <Link to="/jobs" className="flex items-center gap-1.5 self-start text-[13px] font-bold text-terracotta-700 hover:underline">
        <ArrowLeft className="size-3.5" strokeWidth={2.75} /> All jobs <span className="font-normal text-sand-700">/ {job.company.company_name}</span>
      </Link>

      <header className="relative flex flex-col gap-5 overflow-hidden rounded-4xl bg-surface p-5 sm:p-7">
        <span className="absolute -top-28 -right-20 size-64 rounded-full bg-terracotta-200" />
        <div className="relative flex flex-wrap items-start gap-4">
          <Avatar name={job.company.company_name} single size="xl" />
          <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
            <span className="text-sm font-bold">
              {job.company.company_name}
              {job.company.industry && <span className="font-normal text-sand-800"> · {job.company.industry}</span>}
            </span>
            <h1 className="text-[30px] leading-[1.1] break-words sm:text-[38px]">{job.job_title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusMenu job={job} />
            <Button asChild variant="dark">
              <Link to={`/jobs/${job.id}/edit`}>
                <Pencil strokeWidth={2.75} /> Edit
              </Link>
            </Button>
            <ConfirmDialog
              title="Delete this job?"
              description={`“${job.job_title}” and its notes and interviews will be deleted. Contacts stay with the company.`}
              onConfirm={onDelete}
              trigger={
                <Button variant="secondary" size="icon" className="bg-cream" aria-label="Delete job">
                  <Trash2 strokeWidth={2.75} />
                </Button>
              }
            />
          </div>
        </div>
        <div className="relative flex flex-wrap gap-1.5">
          <StatusBadge status={job.applied_status} />
          {[job.job_type, label(job.work_arrangement), label(job.job_source)].filter(Boolean).map((t) => (
            <span key={t} className="rounded-full border border-terracotta px-2.5 py-0.5 text-xs text-terracotta-700">
              {t}
            </span>
          ))}
        </div>
        <div className="relative max-w-xl">
          <StatusTrack status={job.applied_status} />
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <Tabs value={tab} onValueChange={(v) => setParams(v === 'overview' ? {} : { tab: v }, { replace: true })} className="min-w-0 gap-5">
          <div className="scrollbar-none -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <TabsList className="h-auto w-max gap-1 rounded-full bg-surface p-1">
              <TabsTrigger value="overview" className={tabTrigger}>
                Overview
              </TabsTrigger>
              <TabsTrigger value="interviews" className={tabTrigger}>
                Interviews <span className="font-normal text-sand-700">{job.interviews.length}</span>
              </TabsTrigger>
              <TabsTrigger value="notes" className={tabTrigger}>
                Notes <span className="font-normal text-sand-700">{job.notes.length}</span>
              </TabsTrigger>
              <TabsTrigger value="contacts" className={tabTrigger}>
                Contacts <span className="font-normal text-sand-700">{job.contacts.length}</span>
              </TabsTrigger>
              <TabsTrigger value="cover-letter" className={tabTrigger}>
                Cover letter
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="overview">
            <OverviewTab job={job} />
          </TabsContent>
          <TabsContent value="interviews">
            <InterviewsTab job={job} />
          </TabsContent>
          <TabsContent value="notes">
            <NotesTab job={job} />
          </TabsContent>
          <TabsContent value="contacts">
            <ContactsTab job={job} />
          </TabsContent>
          <TabsContent value="cover-letter">
            <CoverLetterTab key={job.updated_at} job={job} />
          </TabsContent>
        </Tabs>

        <aside className="flex flex-col gap-3.5 lg:sticky lg:top-4">
          <NextInterviewCard job={job} />
          <div className="flex flex-col gap-3 rounded-4xl bg-surface p-5">
            <InfoRow label={job.applied_status === 'Saved' ? 'Deadline' : 'Applied'}>
              {job.applied_status === 'Saved'
                ? job.deadline
                  ? `${formatDate(job.deadline)} · ${relativeDay(job.deadline)}`
                  : '—'
                : formatDate(job.applied_date, { year: 'numeric' })}
            </InfoRow>
            <InfoRow label="Salary">{formatSalary(job.salary_min, job.salary_max, job.salary_period)}</InfoRow>
            <InfoRow label="Source">{label(job.job_source) || '—'}</InfoRow>
            <InfoRow label="Location">{[job.location, label(job.work_arrangement)].filter(Boolean).join(' · ') || '—'}</InfoRow>
            <InfoRow label="Added">{formatDate(job.created_at)}</InfoRow>
          </div>
          {peopleOnJob.length > 0 && (
            <div className="flex flex-col gap-3 rounded-4xl bg-surface p-5">
              <Kicker>People</Kicker>
              {peopleOnJob.map((c) => (
                <div key={c.id} className="flex items-center gap-2.5">
                  <Avatar name={c.name} size="sm" />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-bold">{c.name}</span>
                    <span className="truncate text-xs text-sand-700">{c.job_title || label(c.role) || 'Contact'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function InfoRow({ label: l, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-sand-700">{l}</span>
      <span className="text-right font-bold">{children}</span>
    </div>
  );
}
