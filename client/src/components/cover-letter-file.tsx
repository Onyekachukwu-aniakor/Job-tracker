// Cover letter file (PDF or DOCX, up to 7 MB): pick or drop a file, see upload
// progress, then download, replace or remove it. Files are private: the
// download link goes through the API, which checks the job is yours.
//
// With `jobId` the file uploads straight away. Without it (a job that isn't
// saved yet) the picked file is handed to `onPendingChange`, and the job form
// uploads it after creating the job.
import { useRef, useState, type DragEvent } from 'react';
import { CloudUpload, Download, FileText, RefreshCw, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { getErrorMessage } from '@/lib/api';
import {
  checkCoverLetterFile,
  coverLetterFileUrl,
  useFeatures,
  useRemoveCoverLetterFile,
  useUpdateJob,
  useUploadCoverLetter,
} from '@/hooks/api';
import type { CoverLetterUploadResult } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/confirm-dialog';

const ACCEPT = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const fileKind = (name: string) => (name.toLowerCase().endsWith('.docx') ? 'DOCX' : 'PDF');

/**
 * Tells the user what happened to the file's text after an upload:
 * - the empty letter text was filled in from the file;
 * - the letter already had text, which was kept (with a button to replace it);
 * - no text could be read (scanned PDFs are only images).
 */
export function announceText(done: string, result: CoverLetterUploadResult, replace: (text: string) => void) {
  const text = result.extracted_text;
  if (result.cover_letter_filled) {
    toast.success(done, { description: 'The letter text was filled in from the file.' });
  } else if (text) {
    toast.success(done, {
      description: 'Your existing letter text was kept.',
      action: { label: 'Replace text', onClick: () => replace(text) },
      duration: 10_000,
    });
  } else {
    toast.success(done, {
      description: 'Its text couldn’t be read (scanned PDFs are images), so paste the letter if you want it searchable.',
      duration: 8_000,
    });
  }
}

export function CoverLetterFile({
  jobId,
  fileName,
  hasFile,
  pending,
  onPendingChange,
  onTextRead,
  className,
}: {
  jobId?: string;
  fileName?: string | null;
  hasFile?: boolean;
  pending?: File | null;
  onPendingChange?: (file: File | null) => void;
  /** Handle the file's text and the success message yourself (the job form fills its own textarea). */
  onTextRead?: (result: CoverLetterUploadResult, doneMessage: string) => void;
  className?: string;
}) {
  const { data: features, isPending: featuresLoading } = useFeatures();
  const upload = useUploadCoverLetter();
  const update = useUpdateJob();
  const remove = useRemoveCoverLetterFile();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const enabled = features?.cover_letter_files === true;

  const pick = (file: File | undefined) => {
    if (!file) return;
    const problem = checkCoverLetterFile(file);
    if (problem) return void toast.error(problem);

    if (!jobId) return onPendingChange?.(file);

    setProgress(0);
    upload.mutate(
      { jobId, file, onProgress: setProgress },
      {
        onSuccess: (result) => {
          const done = hasFile ? 'Cover letter file replaced' : 'Cover letter file uploaded';
          if (onTextRead) return onTextRead(result, done);
          // mutateAsync, not mutate: the button is clicked later, from the toast, and
          // mutate's own callbacks are skipped if this component has re-mounted since.
          announceText(done, result, (text) =>
            update
              .mutateAsync({ id: jobId, cover_letter: text })
              .then(() => toast.success('Letter text replaced with the file’s text'))
              .catch((err) => toast.error(getErrorMessage(err))),
          );
        },
        onError: (err) => toast.error(getErrorMessage(err, 'Upload failed. Please try again.')),
        onSettled: () => setProgress(null),
      },
    );
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (enabled && !upload.isPending) pick(e.dataTransfer.files[0]);
  };

  const hidden = (
    <input
      ref={input}
      type="file"
      accept={ACCEPT}
      className="hidden"
      onChange={(e) => {
        pick(e.target.files?.[0]);
        e.target.value = ''; // picking the same file again still fires onChange
      }}
    />
  );

  if (!featuresLoading && !enabled) {
    return (
      <div
        aria-disabled
        className={cn('flex items-center gap-4 rounded-3xl border-2 border-dashed border-sand-400 p-4 opacity-70', className)}
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-terracotta-100 text-terracotta-700">
          <CloudUpload className="size-5" strokeWidth={2.75} />
        </span>
        <span className="text-[13px] text-sand-800">
          <b className="text-ink">File uploads aren’t set up on this server yet.</b> You can still paste the letter text.
        </span>
      </div>
    );
  }

  // A file is attached (saved job), or picked and waiting for the job to be saved.
  const shownName = jobId ? (hasFile ? fileName || 'Cover letter' : null) : (pending?.name ?? null);
  if (shownName && progress === null) {
    return (
      <div className={cn('flex flex-wrap items-center gap-3 rounded-3xl bg-surface p-3 pr-4 shadow-soft-sm', className)}>
        {hidden}
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sage text-cream">
          <FileText className="size-5" strokeWidth={2.75} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-bold" title={shownName}>
            {shownName}
          </span>
          <span className="text-[12.5px] text-sand-700">
            {fileKind(shownName)}
            {pending && ` · ${formatSize(pending.size)} · uploads when you save`}
          </span>
        </span>
        <span className="flex gap-1">
          {jobId ? (
            <>
              <Button variant="secondary" size="sm" asChild>
                <a href={coverLetterFileUrl(jobId)} target="_blank" rel="noreferrer">
                  <Download strokeWidth={2.75} /> Download
                </a>
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Replace file" onClick={() => input.current?.click()}>
                <RefreshCw strokeWidth={2.75} />
              </Button>
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" size="icon-sm" aria-label="Remove file" disabled={remove.isPending}>
                    <Trash2 strokeWidth={2.75} />
                  </Button>
                }
                title="Remove this file?"
                description="The uploaded cover letter file is deleted. Any pasted letter text stays."
                confirmLabel="Remove"
                onConfirm={() =>
                  remove.mutate(jobId, {
                    onSuccess: () => toast.success('File removed'),
                    onError: (err) => toast.error(getErrorMessage(err)),
                  })
                }
              />
            </>
          ) : (
            <Button variant="ghost" size="icon-sm" aria-label="Remove file" onClick={() => onPendingChange?.(null)}>
              <X strokeWidth={2.75} />
            </Button>
          )}
        </span>
      </div>
    );
  }

  return (
    <>
    {hidden}
    <button
      type="button"
      disabled={featuresLoading || progress !== null}
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        'flex w-full cursor-pointer items-center gap-4 rounded-3xl border-2 border-dashed p-4 text-left transition-colors disabled:cursor-default',
        dragging ? 'border-terracotta bg-terracotta-100/60' : 'border-sand-400 hover:border-terracotta hover:bg-surface',
        className,
      )}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-terracotta-100 text-terracotta-700">
        <CloudUpload className="size-5" strokeWidth={2.75} />
      </span>
      {progress !== null ? (
        <span className="flex flex-1 flex-col gap-2">
          <span className="text-sm font-bold">Uploading… {Math.round(progress)}%</span>
          <span className="h-2 overflow-hidden rounded-full bg-sand-200">
            <span className="block h-full rounded-full bg-terracotta transition-[width]" style={{ width: `${progress}%` }} />
          </span>
        </span>
      ) : (
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-bold">
            Upload the file you sent <span className="font-normal text-sand-700">(optional)</span>
          </span>
          <span className="text-[13px] text-sand-800">
            Drop a PDF or DOCX here, or click to choose. Up to 7 MB. Its text fills in an empty letter.
          </span>
        </span>
      )}
    </button>
    </>
  );
}
