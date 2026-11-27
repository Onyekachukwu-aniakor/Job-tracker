// Add/edit an interview: POST /api/jobs/:jobId/interviews, PATCH /api/interviews/:id
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useSaveInterview } from '@/hooks/api';
import { getErrorMessage } from '@/lib/api';
import {
  INTERVIEW_FORMATS,
  INTERVIEW_OUTCOMES,
  INTERVIEW_TYPES,
  type InterviewFormat,
  type InterviewOutcome,
  type InterviewType,
} from '@/lib/constants';
import { toDateTimeLocal } from '@/lib/format';
import type { Interview } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ChipGroup, Field, Spinner } from '@/components/common';

const DURATIONS = [15, 30, 45, 60, 90, 120];

export function InterviewDialog({
  open,
  onOpenChange,
  jobId,
  interview,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  interview?: Interview | null;
}) {
  const save = useSaveInterview();
  const [date, setDate] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<InterviewType | null>(null);
  const [format, setFormat] = useState<InterviewFormat | null>('Video');
  const [duration, setDuration] = useState('45');
  const [outcome, setOutcome] = useState<InterviewOutcome>('Pending');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setDate(interview ? toDateTimeLocal(interview.interview_date) : '');
    setTitle(interview?.title ?? '');
    setType(interview?.interview_type ?? null);
    setFormat(interview ? interview.format : 'Video');
    setDuration(interview?.duration_minutes ? String(interview.duration_minutes) : interview ? '' : '45');
    setOutcome(interview?.outcome ?? 'Pending');
    setError('');
  }, [open, interview]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!date) {
      setError('Pick the date and time');
      return;
    }
    save.mutate(
      {
        id: interview?.id,
        jobId,
        interview_date: new Date(date).toISOString(),
        title: title.trim() || null,
        interview_type: type,
        format,
        duration_minutes: duration ? Number(duration) : null,
        outcome,
      },
      {
        onSuccess: () => {
          toast.success(interview ? 'Interview updated' : 'Interview added');
          onOpenChange(false);
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{interview ? 'Edit interview' : 'Add an interview'}</DialogTitle>
          <DialogDescription>Times are shown in your local time zone.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date & time" htmlFor="iv-date" error={error}>
              <Input id="iv-date" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={!!error} />
            </Field>
            <Field label="Name" htmlFor="iv-title">
              <Input id="iv-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Portfolio panel" />
            </Field>
          </div>
          <Field label="Type">
            <ChipGroup ariaLabel="Interview type" options={INTERVIEW_TYPES} value={type} onChange={setType} allowNone />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Format">
              <ChipGroup ariaLabel="Format" options={INTERVIEW_FORMATS} value={format} onChange={setFormat} allowNone />
            </Field>
            <Field label="Length (minutes)" htmlFor="iv-duration">
              <Input
                id="iv-duration"
                type="number"
                min={1}
                max={1440}
                list="iv-durations"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
              <datalist id="iv-durations">
                {DURATIONS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </Field>
          </div>
          <Field label="Outcome">
            <ChipGroup ariaLabel="Outcome" options={INTERVIEW_OUTCOMES} value={outcome} onChange={(v) => v && setOutcome(v)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Spinner />}
              {interview ? 'Save' : 'Add interview'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
