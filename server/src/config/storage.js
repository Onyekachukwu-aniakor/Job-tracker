// Neon Object Storage (S3-compatible) for cover letter files, in a private bucket.
// Files live at cover-letters/<jobId>/<random>-<name>.<ext>. Job ids are UUIDs
// owned by one user, so checking the job's owner covers the file too.
// The storage key is never sent to the browser: uploads use a short-lived
// presigned PUT, and downloads go through GET /api/jobs/:id/cover-letter/file,
// which checks ownership and redirects to a short-lived presigned GET.
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './env.js';
import { HttpError } from '../utils/httpError.js';

export const storageConfigured = Boolean(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY && env.AWS_ENDPOINT_URL_S3);
const Bucket = env.STORAGE_BUCKET;
const UPLOAD_LINK_SECONDS = 600;
const DOWNLOAD_LINK_SECONDS = 300;

const s3 = storageConfigured
  ? new S3Client({
      region: env.AWS_REGION,
      endpoint: env.AWS_ENDPOINT_URL_S3,
      forcePathStyle: true, // Neon requires path-style addressing
      credentials: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY },
      // Don't add checksum headers to presigned uploads: the browser can't
      // compute them, and the upload would be rejected.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    })
  : null;

export const coverLetterPrefix = (jobId) => `cover-letters/${jobId}/`;

export function requireStorage() {
  if (!s3) {
    throw new HttpError(503, 'Cover letter file uploads aren’t set up on this server yet. You can still paste the letter text.');
  }
  return s3;
}

/**
 * A presigned PUT for one file. Content-Type and Content-Length are signed,
 * so the browser must upload exactly the type and size it declared.
 */
export async function signedUploadUrl(key, contentType, size) {
  const command = new PutObjectCommand({ Bucket, Key: key, ContentType: contentType, ContentLength: size });
  return getSignedUrl(requireStorage(), command, {
    expiresIn: UPLOAD_LINK_SECONDS,
    signableHeaders: new Set(['content-type', 'content-length']),
  });
}

/** Size and type of a stored file, or null when it doesn't exist. */
export async function headFile(key) {
  try {
    const head = await requireStorage().send(new HeadObjectCommand({ Bucket, Key: key }));
    return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? '' };
  } catch (err) {
    if (err?.name === 'NotFound' || err?.$metadata?.httpStatusCode === 404) return null;
    throw err;
  }
}

/** The file's bytes (used to read a cover letter's text after upload). */
export async function getFileBytes(key) {
  const res = await requireStorage().send(new GetObjectCommand({ Bucket, Key: key }));
  return res.Body.transformToByteArray();
}

/** A short-lived private download link that saves the file under its original name. */
export async function signedDownloadUrl(key, fileName) {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
  const command = new GetObjectCommand({
    Bucket,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  });
  return getSignedUrl(requireStorage(), command, { expiresIn: DOWNLOAD_LINK_SECONDS });
}

/**
 * Deletes files without failing the request: the database change already
 * happened, and an orphaned file is better than an error the user can't fix.
 */
export async function deleteFiles(keys) {
  const list = keys.filter(Boolean);
  if (!list.length || !s3) return;
  try {
    await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: list.map((Key) => ({ Key })), Quiet: true } }));
  } catch (err) {
    console.error('Could not delete cover letter file(s):', list, err);
  }
}

/** Lets browsers on these origins upload (PUT) and read the bucket. Run via `npm run storage:cors`. */
export async function setBucketCors(origins) {
  await requireStorage().send(
    new PutBucketCorsCommand({
      Bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: origins,
            AllowedMethods: ['PUT', 'GET', 'HEAD'],
            AllowedHeaders: ['*'],
            ExposeHeaders: ['ETag'],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  );
}
