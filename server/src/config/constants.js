// Allowed values for fixed-list columns. Must match the CHECK constraints in
// src/db/migrations/. The React app should use the same lists.
export const JOB_STATUSES = ['Saved', 'Applied', 'Interviewing', 'Offer', 'Rejected', 'Withdrawn'];
export const JOB_SOURCES = ['Indeed', 'LinkedIn', 'Company website', 'Referral', 'Other'];
export const WORK_ARRANGEMENTS = ['Remote', 'Hybrid', 'Onsite'];
export const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];
export const SALARY_PERIODS = ['Year', 'Month', 'Week', 'Day', 'Hour'];
export const REJECTION_STAGES = ['Applied', 'Recruiter screen', 'First interview', 'Final round', 'Offer'];
export const CONTACT_ROLES = ['Recruiter', 'Hiring manager', 'Referral', 'Interviewer', 'Other'];
export const INTERVIEW_TYPES = ['Phone screen', 'Technical', 'Behavioural', 'Final', 'Other'];
export const INTERVIEW_FORMATS = ['Video', 'Phone', 'Onsite'];
export const INTERVIEW_OUTCOMES = ['Pending', 'Passed', 'Failed'];

export const PAGE_SIZES = [10, 25, 50];
export const DEFAULT_PAGE_SIZE = 10;

// Dashboard "coming soon" window: today plus the next 6 days (7 days in total).
export const COMING_SOON_DAYS = 7;

export const AUTH_COOKIE_NAME = 'token';

// Cover letter files (Neon Object Storage, private bucket). The client mirrors these.
export const COVER_LETTER_MAX_BYTES = 7 * 1024 * 1024;
export const COVER_LETTER_TYPES = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};
