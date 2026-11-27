// Loads server/.env and validates every environment variable once at startup,
// so a missing or malformed value fails fast with a clear message.
import 'dotenv/config';
import { z } from 'zod';

const optionalString = z.preprocess((v) => (v === '' ? undefined : v), z.string().optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  // Origin of the React app: used for CORS and for links in emails.
  CLIENT_URL: z.url().default('http://localhost:5173'),
  RESEND_API_KEY: z.string().optional(),
  // Resend's test sender only delivers to your own Resend account email.
  // Use an address on a domain verified in Resend for real users.
  EMAIL_FROM: z.string().default('AI Job Tracker <onboarding@resend.dev>'),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().positive().default(60),
  // Neon Object Storage (S3-compatible, private bucket) for cover letter files.
  // `neon env pull -s object-storage` writes the AWS_* values. Without them the
  // API runs normally and file uploads report that they aren't set up.
  AWS_ACCESS_KEY_ID: optionalString,
  AWS_SECRET_ACCESS_KEY: optionalString,
  AWS_ENDPOINT_URL_S3: z.preprocess((v) => (v === '' ? undefined : v), z.url().optional()),
  AWS_REGION: z.string().default('us-east-1'),
  STORAGE_BUCKET: z.string().default('cover-letters'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
