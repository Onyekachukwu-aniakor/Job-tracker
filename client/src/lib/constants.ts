// Mirrors server/src/config/constants.js: keep the two in step.
export const JOB_STATUSES = ['Saved', 'Applied', 'Interviewing', 'Offer', 'Rejected', 'Withdrawn'] as const;
export const JOB_SOURCES = ['Indeed', 'LinkedIn', 'Company website', 'Referral', 'Other'] as const;
export const WORK_ARRANGEMENTS = ['Remote', 'Hybrid', 'Onsite'] as const;
export const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'] as const;
export const SALARY_PERIODS = ['Year', 'Month', 'Week', 'Day', 'Hour'] as const;
export const REJECTION_STAGES = ['Applied', 'Recruiter screen', 'First interview', 'Final round', 'Offer'] as const;
export const CONTACT_ROLES = ['Recruiter', 'Hiring manager', 'Referral', 'Interviewer', 'Other'] as const;
export const INTERVIEW_TYPES = ['Phone screen', 'Technical', 'Behavioural', 'Final', 'Other'] as const;
export const INTERVIEW_FORMATS = ['Video', 'Phone', 'Onsite'] as const;
export const INTERVIEW_OUTCOMES = ['Pending', 'Passed', 'Failed'] as const;
export const PAGE_SIZES = [10, 25, 50] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];
export type JobSource = (typeof JOB_SOURCES)[number];
export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number];
export type JobType = (typeof JOB_TYPES)[number];
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];
export type RejectionStage = (typeof REJECTION_STAGES)[number];
export type ContactRole = (typeof CONTACT_ROLES)[number];
export type InterviewType = (typeof INTERVIEW_TYPES)[number];
export type InterviewFormat = (typeof INTERVIEW_FORMATS)[number];
export type InterviewOutcome = (typeof INTERVIEW_OUTCOMES)[number];

/** Display labels where the design wording differs from the stored value. */
export const LABELS: Record<string, string> = {
  Onsite: 'On-site',
  'Company website': 'Company site',
};
export const label = (value: string | null | undefined) => (value ? (LABELS[value] ?? value) : '');

export const SALARY_PERIOD_SHORT: Record<SalaryPeriod, string> = {
  Year: 'yr',
  Month: 'mo',
  Week: 'wk',
  Day: 'day',
  Hour: 'hr',
};

/**
 * One colour per status, identical across every mockup in client/design/.
 * Class strings are written out in full so Tailwind can detect them.
 */
export const STATUS_STYLES: Record<
  JobStatus,
  { dot: string; badge: string; tint: string; hero: string; bar: string; kicker: string; blurb: string; path: string }
> = {
  Saved: {
    dot: 'bg-sand-400',
    badge: 'bg-sand-200 text-sand-800',
    tint: 'bg-surface',
    hero: 'bg-sand-400',
    bar: 'bg-sand-300',
    kicker: 'Planning to apply',
    blurb: 'Roles you’ve bookmarked. Deadlines and planned apply dates for the next 7 days surface first.',
    path: 'saved',
  },
  Applied: {
    dot: 'bg-terracotta-300',
    badge: 'border border-terracotta text-terracotta-700',
    tint: 'bg-terracotta-100',
    hero: 'bg-terracotta-300',
    bar: 'bg-terracotta-300',
    kicker: 'Waiting to hear back',
    blurb: 'Applications that are out the door. Anything quiet for more than a week is worth a polite follow-up.',
    path: 'applied',
  },
  Interviewing: {
    dot: 'bg-terracotta',
    badge: 'bg-terracotta-100 text-terracotta-800',
    tint: 'bg-terracotta-200',
    hero: 'bg-terracotta',
    bar: 'bg-terracotta',
    kicker: 'In conversation',
    blurb: 'Roles with interviews on the calendar. Prep notes and contacts live with each job.',
    path: 'interviewing',
  },
  Offer: {
    dot: 'bg-sage',
    badge: 'bg-sage-100 text-sage-800',
    tint: 'bg-sage-200',
    hero: 'bg-sage',
    bar: 'bg-sage',
    kicker: 'Decision time',
    blurb: 'Offers on the table. Compare the numbers side by side and keep an eye on response dates.',
    path: 'offer',
  },
  Rejected: {
    dot: 'bg-sand-600',
    badge: 'bg-sand-200 text-sand-800',
    tint: 'bg-sand-200',
    hero: 'bg-sand-600',
    bar: 'bg-sand-500',
    kicker: 'Closed by the company',
    blurb: 'Not every door opens. Seeing where things ended helps you tune the next application.',
    path: 'rejected',
  },
  Withdrawn: {
    dot: 'bg-sand-800',
    badge: 'bg-sand-300 text-sand-900',
    tint: 'bg-sand-200',
    hero: 'bg-sand-800',
    bar: 'bg-sand-700',
    kicker: 'Closed by you',
    blurb: 'Roles you stepped away from, with the reason kept for future reference.',
    path: 'withdrawn',
  },
};

export const statusFromPath = (path: string | undefined): JobStatus | undefined =>
  JOB_STATUSES.find((s) => STATUS_STYLES[s].path === path);

/** Avatar colour pairs used for company/contact initials in the mockups. */
export const AVATAR_TONES = [
  'bg-terracotta-200 text-terracotta-800',
  'bg-sage-200 text-sage-800',
  'bg-sand-200 text-sand-800',
] as const;

/** Cover letter files. Must match COVER_LETTER_* in server/src/config/constants.js. */
export const COVER_LETTER_MAX_BYTES = 7 * 1024 * 1024;
export const COVER_LETTER_TYPES: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};
