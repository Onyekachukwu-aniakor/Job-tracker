// zod schemas for every request. Used with the validate() middleware.
import { z } from 'zod';
import {
  JOB_STATUSES,
  JOB_SOURCES,
  WORK_ARRANGEMENTS,
  JOB_TYPES,
  CONTACT_ROLES,
  INTERVIEW_TYPES,
  INTERVIEW_FORMATS,
  INTERVIEW_OUTCOMES,
  SALARY_PERIODS,
  REJECTION_STAGES,
  PAGE_SIZES,
  DEFAULT_PAGE_SIZE,
  COVER_LETTER_MAX_BYTES,
  COVER_LETTER_TYPES,
} from '../config/constants.js';

// ---------- helpers ----------

// Treat "" (e.g. a cleared form field) as null so it clears the column.
const blankToNull = (v) => (typeof v === 'string' && v.trim() === '' ? null : v);

const optionalText = (max = 255) => z.preprocess(blankToNull, z.string().trim().max(max).nullable()).optional();
const optionalEnum = (values) => z.preprocess(blankToNull, z.enum(values).nullable()).optional();
const optionalDate = () => z.preprocess(blankToNull, z.iso.date().nullable()).optional(); // 'YYYY-MM-DD'
const optionalUrl = () => z.preprocess(blankToNull, z.url().max(2048).nullable()).optional();
const optionalSalary = () => z.preprocess(blankToNull, z.number().int().min(0).nullable()).optional();
const requiredText = (max = 255) => z.string().trim().min(1, 'Required').max(max);
const email = () => z.string().trim().toLowerCase().pipe(z.email('Invalid email address').max(254));
// bcrypt only uses the first 72 bytes of a password.
const password = () => z.string().min(8, 'Password must be at least 8 characters').max(72);

// Query-string filters: an empty value (?status=) means "no filter".
const blankToUndefined = (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const queryFilter = (schema) => z.preprocess(blankToUndefined, schema.optional());

const atLeastOneField = (schema) =>
  schema.refine((obj) => Object.keys(obj).length > 0, { message: 'Provide at least one field to update' });

// ---------- params ----------

export const idParam = z.object({ id: z.uuid('Invalid id') });
export const jobIdParam = z.object({ jobId: z.uuid('Invalid job id') });

// ---------- auth ----------

export const registerBody = z.object({
  name: requiredText(100),
  email: email(),
  password: password(),
});

export const loginBody = z.object({
  email: email(),
  password: z.string().min(1, 'Required'),
});

export const forgotPasswordBody = z.object({ email: email() });

export const resetPasswordBody = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, 'Invalid reset token'),
  password: password(),
});

// ---------- jobs ----------

const jobFields = {
  company_id: z.uuid('Invalid company id'),
  job_title: requiredText(200),
  job_description: optionalText(50_000),
  job_url: optionalUrl(),
  job_source: optionalEnum(JOB_SOURCES),
  applied_status: z.enum(JOB_STATUSES).optional(), // database default: Saved
  planned_apply_date: optionalDate(),
  applied_date: optionalDate(),
  deadline: optionalDate(),
  location: optionalText(200),
  work_arrangement: optionalEnum(WORK_ARRANGEMENTS),
  job_type: optionalEnum(JOB_TYPES),
  salary_min: optionalSalary(),
  salary_max: optionalSalary(),
  salary_period: z.enum(SALARY_PERIODS).optional(), // database default: Year
  offer_respond_by: optionalDate(),
  withdrawal_reason: optionalText(500),
  rejection_stage: optionalEnum(REJECTION_STAGES),
  cover_letter: optionalText(50_000),
};

export const createJobBody = z.object(jobFields);

// POST /api/jobs/:id/cover-letter/upload: what the browser is about to upload.
export const coverLetterUploadBody = z.object({
  file_name: requiredText(255),
  content_type: z.enum(Object.keys(COVER_LETTER_TYPES), { message: 'Cover letters must be PDF or DOCX files' }),
  size: z
    .number()
    .int()
    .min(1, 'That file is empty')
    .max(COVER_LETTER_MAX_BYTES, 'Cover letters can be up to 7 MB'),
});

// PUT /api/jobs/:id/cover-letter/file, after the browser uploads to storage.
export const attachCoverLetterBody = z.object({
  pathname: z.string().trim().min(1).max(1024),
  file_name: requiredText(255),
});
export const updateJobBody = atLeastOneField(z.object(jobFields).partial());

export const JOB_SORT_FIELDS = [
  'job_title',
  'company_name',
  'applied_status',
  'deadline',
  'planned_apply_date',
  'applied_date',
  'offer_respond_by',
  'next_interview',
  'created_at',
  'updated_at',
];

export const listJobsQuery = z.object({
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(
    blankToUndefined,
    z.coerce
      .number()
      .int()
      .refine((n) => PAGE_SIZES.includes(n), { message: `limit must be one of ${PAGE_SIZES.join(', ')}` })
      .default(DEFAULT_PAGE_SIZE),
  ),
  search: queryFilter(z.string().trim().max(200)),
  status: queryFilter(z.enum(JOB_STATUSES)),
  job_source: queryFilter(z.enum(JOB_SOURCES)),
  job_type: queryFilter(z.enum(JOB_TYPES)),
  work_arrangement: queryFilter(z.enum(WORK_ARRANGEMENTS)),
  // Cover letters page: jobs that have / are missing a cover letter (text or file)
  cover_letter: queryFilter(z.enum(['with', 'missing'])),
  sort: z.preprocess(blankToUndefined, z.enum(JOB_SORT_FIELDS).default('created_at')),
  order: z.preprocess(blankToUndefined, z.enum(['asc', 'desc']).default('desc')),
});

// ---------- dashboard ----------

// The client sends its local date so "next 7 days" matches the user's time zone.
export const dashboardQuery = z.object({ date: queryFilter(z.iso.date()) });

// ---------- companies ----------

const companyFields = {
  company_name: requiredText(200),
  about: optionalText(10_000),
  website: optionalUrl(),
  industry: optionalText(100),
  location: optionalText(200),
};

export const createCompanyBody = z.object(companyFields);
export const updateCompanyBody = atLeastOneField(z.object(companyFields).partial());
export const listCompaniesQuery = z.object({ search: queryFilter(z.string().trim().max(200)) });

// ---------- contacts ----------

const contactFields = {
  company_id: z.uuid('Invalid company id'),
  job_id: z.preprocess(blankToNull, z.uuid('Invalid job id').nullable()).optional(),
  name: requiredText(200),
  role: optionalEnum(CONTACT_ROLES),
  email: z.preprocess(blankToNull, email().nullable()).optional(),
  job_title: optionalText(200),
  phone: z.preprocess(blankToNull, z.string().trim().max(40).regex(/^[0-9+()\-.\s]+$/, 'Invalid phone number').nullable()).optional(),
  last_contacted: optionalDate(),
  notes: optionalText(10_000),
};

export const createContactBody = z.object(contactFields);
export const updateContactBody = atLeastOneField(z.object(contactFields).partial());
export const listContactsQuery = z.object({
  company_id: queryFilter(z.uuid()),
  job_id: queryFilter(z.uuid()),
  role: queryFilter(z.enum(CONTACT_ROLES)),
  search: queryFilter(z.string().trim().max(200)),
});

// ---------- search (command palette) ----------

export const searchQuery = z.object({ q: z.string().trim().min(1, 'Required').max(200) });

// ---------- interviews ----------

const interviewFields = {
  // ISO 8601 with time zone, e.g. 2026-12-01T14:30:00Z or 2026-12-01T14:30:00+01:00
  interview_date: z.iso.datetime({ offset: true }),
  interview_type: optionalEnum(INTERVIEW_TYPES),
  outcome: z.enum(INTERVIEW_OUTCOMES).optional(), // database default: Pending
  title: optionalText(200),
  format: optionalEnum(INTERVIEW_FORMATS),
  duration_minutes: z.preprocess(blankToNull, z.number().int().min(1).max(1440).nullable()).optional(),
};

export const createInterviewBody = z.object(interviewFields);
export const updateInterviewBody = atLeastOneField(z.object(interviewFields).partial());

// ---------- notes ----------

export const noteBody = z.object({ note: requiredText(10_000) });
