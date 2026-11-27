// Cover letter files (PDF or DOCX, up to 7 MB), in a private Neon Object Storage bucket.
//
// Upload flow (the file never passes through this server, because Vercel
// caps function request bodies at ~4.5 MB):
//   1. POST /api/jobs/:id/cover-letter/upload { file_name, content_type, size }:
//      we check the job is the user's and return a 10-minute presigned PUT for
//      a new key in that job's folder, signed for exactly that type and size.
//   2. The browser PUTs the file straight to storage.
//   3. PUT /api/jobs/:id/cover-letter/file { pathname, file_name }: we check the
//      key is in that job's folder and the stored file's size and type, then
//      save it on the job (and delete the file it replaces). We also read the
//      file's text: it fills the job's cover letter text when that is empty,
//      and is returned so the UI can offer to replace existing text.
// Download: GET .../file checks ownership and redirects to a 5-minute signed link.
import crypto from 'node:crypto';
import { sql } from '../config/db.js';
import { COVER_LETTER_MAX_BYTES, COVER_LETTER_TYPES } from '../config/constants.js';
import {
  coverLetterPrefix,
  deleteFiles,
  getFileBytes,
  headFile,
  requireStorage,
  signedDownloadUrl,
  signedUploadUrl,
} from '../config/storage.js';
import { HttpError, notFound } from '../utils/httpError.js';
import { extractCoverLetterText } from '../utils/extractText.js';

async function findOwnedJob(jobId, userId) {
  const [job] = await sql`
    SELECT id, cover_letter_file_path, cover_letter_file_name
    FROM jobs WHERE id = ${jobId} AND user_id = ${userId}`;
  if (!job) throw notFound('Job');
  return job;
}

/** URL-safe, readable part of the original file name. */
const safeBase = (fileName) =>
  fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[^\w-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'cover-letter';

// POST /api/jobs/:id/cover-letter/upload
export async function createUploadUrl(req, res) {
  requireStorage();
  const { id } = req.valid.params;
  const { file_name, content_type, size } = req.valid.body;
  await findOwnedJob(id, req.user.id);

  const ext = COVER_LETTER_TYPES[content_type];
  if (!file_name.toLowerCase().endsWith(ext)) {
    throw new HttpError(400, `A ${ext.slice(1).toUpperCase()} file must end in ${ext}`);
  }
  // Random part: unguessable, and never clashes with an earlier upload.
  const pathname = `${coverLetterPrefix(id)}${crypto.randomUUID()}-${safeBase(file_name)}${ext}`;
  const uploadUrl = await signedUploadUrl(pathname, content_type, size);
  res.json({ upload_url: uploadUrl, pathname, headers: { 'Content-Type': content_type } });
}

// PUT /api/jobs/:id/cover-letter/file { pathname, file_name }
export async function attachFile(req, res) {
  requireStorage();
  const { id } = req.valid.params;
  const { pathname, file_name } = req.valid.body;
  const job = await findOwnedJob(id, req.user.id);

  if (!pathname.startsWith(coverLetterPrefix(id)) || pathname.includes('..')) {
    throw new HttpError(400, 'That file doesn’t belong to this job');
  }
  const file = await headFile(pathname);
  if (!file) throw new HttpError(400, 'Upload not found. Try uploading the file again.');
  if (file.size > COVER_LETTER_MAX_BYTES || !COVER_LETTER_TYPES[file.contentType]) {
    await deleteFiles([pathname]);
    throw new HttpError(400, 'Cover letters must be PDF or DOCX files up to 7 MB');
  }

  // A file whose text can't be read (e.g. a scanned PDF) is still attached.
  const text = await extractCoverLetterText(await getFileBytes(pathname), file.contentType);

  // Fill the letter text only when it's empty: never overwrite what the user wrote.
  const [updated] = await sql`
    UPDATE jobs SET
      cover_letter_file_path = ${pathname},
      cover_letter_file_name = ${file_name},
      cover_letter = CASE
        WHEN ${text}::text IS NOT NULL AND coalesce(btrim(cover_letter), '') = '' THEN ${text}::text
        ELSE cover_letter
      END
    WHERE id = ${id} AND user_id = ${req.user.id}
    RETURNING cover_letter_file_name, (cover_letter IS NOT DISTINCT FROM ${text}::text) AS letter_matches`;
  if (!updated) throw notFound('Job');

  if (job.cover_letter_file_path && job.cover_letter_file_path !== pathname) {
    await deleteFiles([job.cover_letter_file_path]);
  }
  res.json({
    file: { name: updated.cover_letter_file_name, size: file.size, content_type: file.contentType },
    // extracted_text: null when no text could be read.
    // cover_letter_filled: the letter text now holds the file's text.
    extracted_text: text,
    cover_letter_filled: text !== null && updated.letter_matches,
  });
}

// GET /api/jobs/:id/cover-letter/file: redirects to a short-lived signed link
export async function downloadFile(req, res) {
  requireStorage();
  const job = await findOwnedJob(req.valid.params.id, req.user.id);
  if (!job.cover_letter_file_path) throw notFound('Cover letter file');

  const url = await signedDownloadUrl(job.cover_letter_file_path, job.cover_letter_file_name || 'cover-letter');
  res.set('Cache-Control', 'no-store');
  res.redirect(302, url);
}

// DELETE /api/jobs/:id/cover-letter/file
export async function removeFile(req, res) {
  const { id } = req.valid.params;
  const job = await findOwnedJob(id, req.user.id);
  if (!job.cover_letter_file_path) return res.status(204).end();

  await sql`
    UPDATE jobs SET cover_letter_file_path = NULL, cover_letter_file_name = NULL
    WHERE id = ${id} AND user_id = ${req.user.id}`;
  await deleteFiles([job.cover_letter_file_path]);
  res.status(204).end();
}
