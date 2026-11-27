// client/design/Add Job.dc.html: add (/jobs/new) and edit (/jobs/:id/edit).
// POST /api/jobs or PATCH /api/jobs/:id, then POST /api/jobs/:id/notes for the first note.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ArrowLeft, CalendarClock, Info, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useCreateJob, useCreateNote, useJob, useUpdateJob, useUploadCoverLetter } from '@/hooks/api';
import { announceText, CoverLetterFile } from '@/components/cover-letter-file';
import type { CoverLetterUploadResult } from '@/lib/types';
import { getErrorMessage, getFieldErrors } from '@/lib/api';
import {
  JOB_SOURCES,
  JOB_STATUSES,
  JOB_TYPES,
  REJECTION_STAGES,
  SALARY_PERIODS,
  STATUS_STYLES,
  WORK_ARRANGEMENTS,
  label,
  type JobSource,
  type JobStatus,
  type JobType,
  type RejectionStage,
  type SalaryPeriod,
  type WorkArrangement,
} from '@/lib/constants';
import { daysFromToday, formatDate, formatSalary, relativeDay, todayISO } from '@/lib/format';
import type { JobInput } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, ChipGroup, Field, Spinner } from '@/components/common';
import { CompanyPicker, type PickedCompany } from '@/components/company-picker';
import { StatusDot } from '@/components/status';

interface FormState {
  job_title: string;
  job_url: string;
  job_type: JobType | null;
  work_arrangement: WorkArrangement | null;
  location: string;
  job_source: JobSource | null;
  company: PickedCompany | null;
  applied_status: JobStatus;
  planned_apply_date: string;
  applied_date: string;
  deadline: string;
  offer_respond_by: string;
  withdrawal_reason: string;
  rejection_stage: RejectionStage | null;
  salary_min: string;
  salary_max: string;
  salary_period: SalaryPeriod;
  job_description: string;
  cover_letter: string;
  first_note: string;
}

const EMPTY: FormState = {
  job_title: '',
  job_url: '',
  job_type: 'Full-time',
  work_arrangement: null,
  location: '',
  job_source: null,
  company: null,
  applied_status: 'Saved',
  planned_apply_date: '',
  applied_date: '',
  deadline: '',
  offer_respond_by: '',
  withdrawal_reason: '',
  rejection_stage: null,
  salary_min: '',
  salary_max: '',
  salary_period: 'Year',
  job_description: '',
  cover_letter: '',
  first_note: '',
};

/** "$165,000" → 165000; "" → null */
const toNumber = (s: string) => {
  const digits = s.replace(/[^\d]/g, '');
  return digits ? Number(digits) : null;
};
const orNull = (s: string) => (s.trim() ? s.trim() : null);

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="grid gap-5 rounded-4xl bg-surface p-5 sm:p-7 md:grid-cols-[180px_minmax(0,1fr)] md:gap-7 lg:grid-cols-[200px_minmax(0,1fr)]">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[22px]">{title}</h2>
        <p className="text-[13px] leading-relaxed text-sand-800">{hint}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

export default function JobFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data: existing, isPending: loadingExisting, isError } = useJob(id);
  const createJob = useCreateJob();
  const updateJob = useUpdateJob();
  const createNote = useCreateNote();
  const uploadFile = useUploadCoverLetter();
  // New jobs only: the picked file uploads once the job exists.
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const [form, setForm] = useState<FormState>(() => {
    const preset = params.get('status') as JobStatus | null;
    return preset && JOB_STATUSES.includes(preset)
      ? { ...EMPTY, applied_status: preset, applied_date: preset === 'Saved' ? '' : todayISO() }
      : EMPTY;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);

  // Fill the form once when editing.
  useEffect(() => {
    if (!existing || loaded) return;
    setForm({
      job_title: existing.job_title,
      job_url: existing.job_url ?? '',
      job_type: existing.job_type,
      work_arrangement: existing.work_arrangement,
      location: existing.location ?? '',
      job_source: existing.job_source,
      company: existing.company,
      applied_status: existing.applied_status,
      planned_apply_date: existing.planned_apply_date ?? '',
      applied_date: existing.applied_date ?? '',
      deadline: existing.deadline ?? '',
      offer_respond_by: existing.offer_respond_by ?? '',
      withdrawal_reason: existing.withdrawal_reason ?? '',
      rejection_stage: existing.rejection_stage,
      salary_min: existing.salary_min?.toLocaleString() ?? '',
      salary_max: existing.salary_max?.toLocaleString() ?? '',
      salary_period: existing.salary_period,
      job_description: existing.job_description ?? '',
      cover_letter: existing.cover_letter ?? '',
      first_note: '',
    });
    setLoaded(true);
  }, [existing, loaded]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors(({ [key]: _omit, ...rest }) => rest);
  };

  // Editing: the file uploads straight away, so put its text in this form's text box
  // (otherwise saving the form would write the old, empty box back).
  const onFileTextRead = (result: CoverLetterUploadResult, done: string) => {
    const text = result.extracted_text;
    if (text && !form.cover_letter.trim()) {
      set('cover_letter', text);
      toast.success(done, { description: 'The letter text below was filled in from the file.' });
    } else {
      announceText(done, { ...result, cover_letter_filled: false }, (t) => {
        set('cover_letter', t);
        toast.success('Letter text replaced. Save to keep it.');
      });
    }
  };

  const setStatus = (status: JobStatus) =>
    setForm((f) => ({
      ...f,
      applied_status: status,
      // Moving past Saved usually means "I applied today".
      applied_date: status !== 'Saved' && !f.applied_date ? todayISO() : f.applied_date,
    }));

  const saving = createJob.isPending || updateJob.isPending || createNote.isPending || uploadFile.isPending;
  const min = toNumber(form.salary_min);
  const max = toNumber(form.salary_max);
  const isSaved = form.applied_status === 'Saved';

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.job_title.trim()) e.job_title = 'Add the job title';
    if (!form.company) e.company_id = 'Pick or add a company';
    if (min != null && max != null && min > max) e.salary_min = 'Minimum can’t be above maximum';
    if (form.job_url.trim() && !/^https?:\/\/\S+\.\S+/.test(form.job_url.trim()))
      e.job_url = 'Paste the full link, starting with https://';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!validate()) {
      toast.error('Check the highlighted fields');
      return;
    }
    const payload: JobInput = {
      company_id: form.company!.id,
      job_title: form.job_title.trim(),
      job_url: orNull(form.job_url),
      job_type: form.job_type,
      work_arrangement: form.work_arrangement,
      location: orNull(form.location),
      job_source: form.job_source,
      applied_status: form.applied_status,
      planned_apply_date: orNull(form.planned_apply_date), // kept after applying, for the record
      applied_date: isSaved ? null : orNull(form.applied_date),
      deadline: orNull(form.deadline),
      offer_respond_by: form.applied_status === 'Offer' ? orNull(form.offer_respond_by) : null,
      withdrawal_reason: form.applied_status === 'Withdrawn' ? orNull(form.withdrawal_reason) : null,
      rejection_stage: form.applied_status === 'Rejected' ? form.rejection_stage : null,
      salary_min: min,
      salary_max: max,
      salary_period: form.salary_period,
      job_description: orNull(form.job_description),
      cover_letter: orNull(form.cover_letter),
    };
    try {
      const job = isEdit ? await updateJob.mutateAsync({ id: id!, ...payload }) : await createJob.mutateAsync(payload);
      if (!isEdit && form.first_note.trim()) await createNote.mutateAsync({ jobId: job.id, note: form.first_note.trim() });
      const done = isEdit ? 'Job updated' : `${job.job_title} added to ${job.applied_status}`;
      if (!isEdit && pendingFile) {
        let result;
        try {
          result = await uploadFile.mutateAsync({ jobId: job.id, file: pendingFile });
        } catch (err) {
          // The job is saved; send them where they can retry the file.
          toast.error(`Job saved, but the file didn’t upload: ${getErrorMessage(err, 'please try again')}`);
          navigate(`/jobs/${job.id}?tab=cover-letter`);
          return;
        }
        // An empty letter was filled from the file; typed text is kept, with an offer to replace it.
        // mutateAsync: by the time the toast's button is clicked, this page has unmounted.
        announceText(done, result, (text) =>
          updateJob
            .mutateAsync({ id: job.id, cover_letter: text })
            .then(() => toast.success('Letter text replaced with the file’s text'))
            .catch((err) => toast.error(getErrorMessage(err))),
        );
        navigate(`/jobs/${job.id}?tab=cover-letter`);
        return;
      }
      toast.success(done);
      navigate(`/jobs/${job.id}`, { replace: isEdit });
    } catch (err) {
      const fields = getFieldErrors(err);
      if (Object.keys(fields).length) setErrors(fields);
      toast.error(getErrorMessage(err));
    }
  };

  const preview = useMemo(() => {
    const soon = isSaved && form.deadline && daysFromToday(form.deadline) >= 0 && daysFromToday(form.deadline) < 7;
    const planSoon =
      isSaved && form.planned_apply_date && daysFromToday(form.planned_apply_date) >= 0 && daysFromToday(form.planned_apply_date) < 7;
    return { soon, planSoon };
  }, [isSaved, form.deadline, form.planned_apply_date]);

  if (isEdit && loadingExisting) {
    return (
      <div className="grid min-h-60 place-items-center">
        <Spinner className="size-6 text-sand-700" />
      </div>
    );
  }
  if (isEdit && isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-3xl">Job not found</h1>
        <Button asChild variant="outline">
          <Link to="/jobs">Back to all jobs</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="flex flex-1 basis-64 flex-col gap-2">
          <Link
            to={isEdit ? `/jobs/${id}` : '/jobs'}
            className="flex items-center gap-1.5 self-start text-[13px] font-bold text-terracotta-700 hover:underline"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2.75} />
            {isEdit ? 'Back to job' : 'All jobs'}
          </Link>
          <h1 className="text-[34px] leading-none sm:text-[44px]">{isEdit ? 'Edit job' : 'Add a job'}</h1>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={saving}>
            {saving && <Spinner />}
            {isEdit ? 'Save changes' : 'Save job'}
          </Button>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Section title="The role" hint="What you’re applying for.">
            <Field label="Job title" htmlFor="job_title" error={errors.job_title}>
              <Input
                id="job_title"
                value={form.job_title}
                onChange={(e) => set('job_title', e.target.value)}
                placeholder="Senior Designer, Platform"
                aria-invalid={!!errors.job_title}
                autoFocus={!isEdit}
              />
            </Field>
            <Field label="Posting link" htmlFor="job_url" error={errors.job_url}>
              <div className="relative">
                <Link2 className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-sand-700" strokeWidth={2.75} />
                <Input
                  id="job_url"
                  type="url"
                  inputMode="url"
                  value={form.job_url}
                  onChange={(e) => set('job_url', e.target.value)}
                  placeholder="https://careers.example.com/role/123"
                  className="pl-11"
                  aria-invalid={!!errors.job_url}
                />
              </div>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Job type">
                <ChipGroup ariaLabel="Job type" options={JOB_TYPES} value={form.job_type} onChange={(v) => set('job_type', v)} allowNone />
              </Field>
              <Field label="Work setup">
                <ChipGroup
                  ariaLabel="Work setup"
                  options={WORK_ARRANGEMENTS}
                  value={form.work_arrangement}
                  onChange={(v) => set('work_arrangement', v)}
                  renderLabel={label}
                  allowNone
                />
              </Field>
              <Field label="Location" htmlFor="location">
                <Input id="location" value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="San Francisco, CA" />
              </Field>
              <Field label="Source">
                <Select value={form.job_source ?? ''} onValueChange={(v) => set('job_source', v as JobSource)}>
                  <SelectTrigger className="w-full" aria-label="Source">
                    <SelectValue placeholder="Where did you find it?" />
                  </SelectTrigger>
                  <SelectContent>
                    {JOB_SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {label(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </Section>

          <Section title="Company" hint="Pick one you’ve saved, or add a new one.">
            <Field label="Company" htmlFor="company" error={errors.company_id}>
              <CompanyPicker id="company" value={form.company} onChange={(c) => set('company', c)} invalid={!!errors.company_id} />
            </Field>
          </Section>

          <Section title="Status & dates" hint="Saved jobs use a planned apply date. Once applied, record the real date.">
            <ChipGroup
              ariaLabel="Status"
              options={JOB_STATUSES}
              value={form.applied_status}
              onChange={(v) => v && setStatus(v)}
              renderLabel={(s) => (
                <>
                  <StatusDot status={s} className={cn(form.applied_status === s && s === 'Withdrawn' && 'bg-sand-400')} />
                  {s}
                </>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              {isSaved ? (
                <Field label="Planned apply date" htmlFor="planned_apply_date">
                  <Input id="planned_apply_date" type="date" value={form.planned_apply_date} onChange={(e) => set('planned_apply_date', e.target.value)} />
                </Field>
              ) : (
                <Field label="Applied on" htmlFor="applied_date" error={errors.applied_date}>
                  <Input id="applied_date" type="date" max={todayISO()} value={form.applied_date} onChange={(e) => set('applied_date', e.target.value)} />
                </Field>
              )}
              <Field
                label="Application deadline"
                htmlFor="deadline"
                hint={form.deadline ? relativeDay(form.deadline) : undefined}
              >
                <Input id="deadline" type="date" value={form.deadline} onChange={(e) => set('deadline', e.target.value)} />
              </Field>
              {form.applied_status === 'Offer' && (
                <Field label="Respond to offer by" htmlFor="offer_respond_by" hint={form.offer_respond_by ? relativeDay(form.offer_respond_by) : undefined}>
                  <Input id="offer_respond_by" type="date" value={form.offer_respond_by} onChange={(e) => set('offer_respond_by', e.target.value)} />
                </Field>
              )}
              {form.applied_status === 'Withdrawn' && (
                <Field label="Why did you withdraw?" htmlFor="withdrawal_reason" className="sm:col-span-2">
                  <Input
                    id="withdrawal_reason"
                    value={form.withdrawal_reason}
                    onChange={(e) => set('withdrawal_reason', e.target.value)}
                    placeholder="Salary below range, relocation required…"
                  />
                </Field>
              )}
            </div>
            {form.applied_status === 'Rejected' && (
              <Field label="How far did it get?">
                <ChipGroup ariaLabel="Stage reached" options={REJECTION_STAGES} value={form.rejection_stage} onChange={(v) => set('rejection_stage', v)} allowNone />
              </Field>
            )}
          </Section>

          <Section title="Pay" hint="Optional. Minimum can’t be above maximum.">
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_150px]">
              <Field label="Minimum" htmlFor="salary_min" error={errors.salary_min}>
                <Input
                  id="salary_min"
                  inputMode="numeric"
                  value={form.salary_min}
                  onChange={(e) => set('salary_min', e.target.value)}
                  onBlur={() => min != null && set('salary_min', min.toLocaleString())}
                  placeholder="165,000"
                  aria-invalid={!!errors.salary_min}
                />
              </Field>
              <Field label="Maximum" htmlFor="salary_max" error={errors.salary_max}>
                <Input
                  id="salary_max"
                  inputMode="numeric"
                  value={form.salary_max}
                  onChange={(e) => set('salary_max', e.target.value)}
                  onBlur={() => max != null && set('salary_max', max.toLocaleString())}
                  placeholder="190,000"
                />
              </Field>
              <Field label="Per">
                <Select value={form.salary_period} onValueChange={(v) => set('salary_period', v as SalaryPeriod)}>
                  <SelectTrigger className="w-full" aria-label="Salary period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SALARY_PERIODS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </Section>

          <Section title="Job description" hint="Paste the posting. Listings disappear, your copy won’t.">
            <Textarea
              value={form.job_description}
              onChange={(e) => set('job_description', e.target.value)}
              placeholder="Responsibilities, requirements, benefits…"
              className="min-h-36"
              aria-label="Job description"
            />
          </Section>

          <Section title="Cover letter" hint="Paste the letter you sent, upload the file (PDF or DOCX, up to 7 MB), or both.">
            <Textarea
              value={form.cover_letter}
              onChange={(e) => set('cover_letter', e.target.value)}
              placeholder="Dear hiring team…"
              className="min-h-36"
              aria-label="Cover letter text"
            />
            {isEdit ? (
              <CoverLetterFile
                jobId={id}
                fileName={existing?.cover_letter_file_name}
                hasFile={existing?.has_cover_letter_file}
                onTextRead={onFileTextRead}
                className="bg-background"
              />
            ) : (
              <CoverLetterFile pending={pendingFile} onPendingChange={setPendingFile} className="bg-background" />
            )}
          </Section>

          {!isEdit && (
            <Section title="First note" hint="Anything you want to remember.">
              <Textarea
                value={form.first_note}
                onChange={(e) => set('first_note', e.target.value)}
                placeholder="Referred by Dana. Team is migrating to a new token system…"
                aria-label="First note"
              />
            </Section>
          )}

          <div className="flex justify-end gap-2 lg:hidden">
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" size="lg" disabled={saving}>
              {saving && <Spinner />}
              {isEdit ? 'Save changes' : 'Save job'}
            </Button>
          </div>
        </div>

        <aside className="sticky top-4 hidden flex-col gap-3.5 lg:flex">
          <div className="relative flex flex-col gap-4 overflow-hidden rounded-4xl bg-ink p-6 text-cream">
            <span className="absolute -top-20 -right-16 size-48 rounded-full bg-terracotta" />
            <span className="relative text-xs font-bold tracking-[0.06em] text-sand-300 uppercase">Preview</span>
            <div className="relative flex items-center gap-3">
              <Avatar name={form.company?.company_name || '?'} single size="lg" />
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-bold">{form.company?.company_name || 'Company'}</span>
                <span className="truncate text-[13px] text-sand-300">
                  {[form.location, label(form.work_arrangement)].filter(Boolean).join(' · ') || 'Location'}
                </span>
              </div>
            </div>
            <span className="relative font-heading text-[26px] leading-tight break-words">{form.job_title || 'Job title'}</span>
            <dl className="relative flex flex-col rounded-3xl bg-sand-800 px-4 py-1 text-[13.5px]">
              <div className="flex justify-between border-b border-sand-700 py-2.5">
                <dt className="text-sand-300">Status</dt>
                <dd className="flex items-center gap-1.5 font-bold">
                  <span className={cn('size-2 rounded-full', STATUS_STYLES[form.applied_status].dot)} />
                  {form.applied_status}
                </dd>
              </div>
              <div className="flex justify-between border-b border-sand-700 py-2.5">
                <dt className="text-sand-300">{isSaved ? 'Apply by' : 'Applied'}</dt>
                <dd className="font-bold">{formatDate(isSaved ? form.planned_apply_date : form.applied_date)}</dd>
              </div>
              <div className="flex justify-between border-b border-sand-700 py-2.5">
                <dt className="text-sand-300">Deadline</dt>
                <dd className="font-bold">{formatDate(form.deadline)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-sand-300">Salary</dt>
                <dd className="font-bold">{formatSalary(min, max, form.salary_period)}</dd>
              </div>
            </dl>
          </div>
          {(preview.soon || preview.planSoon) && (
            <div className="flex items-start gap-3 rounded-3xl bg-sage-100 p-4 text-[13.5px] leading-relaxed text-sage-900">
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-sage-800" strokeWidth={2.75} />
              <span>
                This job will show on your dashboard under{' '}
                <b>{preview.soon ? 'Deadlines this week' : 'Planned to apply'}</b>.
              </span>
            </div>
          )}
          {!isSaved && !form.applied_date && (
            <div className="flex items-start gap-3 rounded-3xl bg-terracotta-100 p-4 text-[13.5px] text-terracotta-900">
              <Info className="mt-0.5 size-4 shrink-0" strokeWidth={2.75} />
              Add the date you applied so it counts toward “applied this week”.
            </div>
          )}
        </aside>
      </div>
    </form>
  );
}
