// Shapes returned by the Express API (server/src/controller/*).
import type {
  ContactRole,
  InterviewFormat,
  InterviewOutcome,
  InterviewType,
  JobSource,
  JobStatus,
  JobType,
  RejectionStage,
  SalaryPeriod,
  WorkArrangement,
} from './constants';

/** 'YYYY-MM-DD' (DATE column) */
export type ISODate = string;
/** ISO 8601 timestamp (TIMESTAMPTZ column) */
export type ISODateTime = string;

export interface User {
  id: string;
  name: string;
  email: string;
  created_at: ISODateTime;
}

export interface Company {
  id: string;
  company_name: string;
  about: string | null;
  website: string | null;
  industry: string | null;
  location: string | null;
}

export interface CompanyListItem extends Company {
  job_count: number;
  contact_count: number;
  interview_count: number;
  statuses: JobStatus[];
  last_activity: ISODateTime | null;
}

export interface CompanyDetail extends Company {
  jobs: Pick<
    JobListItem,
    'id' | 'job_title' | 'applied_status' | 'applied_date' | 'deadline' | 'location' | 'created_at' | 'updated_at'
  >[];
  contacts: Contact[];
}

export interface Contact {
  id: string;
  company_id: string;
  job_id: string | null;
  name: string;
  role: ContactRole | null;
  email: string | null;
  job_title: string | null;
  phone: string | null;
  last_contacted: ISODate | null;
  notes: string | null;
}

export interface ContactListItem extends Contact {
  company_name: string;
  linked_job_title: string | null;
  linked_job_status: JobStatus | null;
}

export interface Interview {
  id: string;
  job_id: string;
  interview_date: ISODateTime;
  interview_type: InterviewType | null;
  outcome: InterviewOutcome;
  title: string | null;
  format: InterviewFormat | null;
  duration_minutes: number | null;
}

export interface Note {
  id: string;
  job_id: string;
  note: string;
  created_at: ISODateTime;
}

interface JobCore {
  id: string;
  company_id: string;
  job_title: string;
  job_url: string | null;
  job_source: JobSource | null;
  applied_status: JobStatus;
  planned_apply_date: ISODate | null;
  applied_date: ISODate | null;
  deadline: ISODate | null;
  location: string | null;
  work_arrangement: WorkArrangement | null;
  job_type: JobType | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_period: SalaryPeriod;
  offer_respond_by: ISODate | null;
  withdrawal_reason: string | null;
  rejection_stage: RejectionStage | null;
  status_changed_at: ISODateTime;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface JobListItem extends JobCore {
  company_name: string;
  has_cover_letter_file: boolean;
  has_cover_letter_text: boolean;
  cover_letter_excerpt: string | null;
  next_interview_date: ISODateTime | null;
  next_interview_type: InterviewType | null;
  next_interview_title: string | null;
  next_interview_format: InterviewFormat | null;
  primary_contact: string | null;
}

export interface Job extends JobCore {
  job_description: string | null;
  cover_letter: string | null;
  cover_letter_file_name: string | null;
  has_cover_letter_file: boolean;
}

export interface JobDetail extends Job {
  company: Company;
  contacts: Contact[];
  interviews: Interview[];
  notes: Note[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

export interface JobListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: JobStatus;
  job_source?: JobSource;
  job_type?: JobType;
  work_arrangement?: WorkArrangement;
  cover_letter?: 'with' | 'missing';
  sort?:
    | 'job_title'
    | 'company_name'
    | 'applied_status'
    | 'deadline'
    | 'planned_apply_date'
    | 'applied_date'
    | 'offer_respond_by'
    | 'next_interview'
    | 'created_at'
    | 'updated_at';
  order?: 'asc' | 'desc';
}

export interface DashboardJob {
  id: string;
  job_title: string;
  company_name: string;
  location: string | null;
  deadline: ISODate | null;
  planned_apply_date: ISODate | null;
  job_url: string | null;
}

export interface DashboardData {
  summary: {
    total_applied: number;
    saved: number;
    applied: number;
    interviewing: number;
    offers: number;
    rejected: number;
    withdrawn: number;
    total: number;
    applied_this_week: number;
    deadlines_coming_soon: number;
  };
  upcomingDeadlines: DashboardJob[];
  upcomingPlannedApplications: DashboardJob[];
  upcomingInterviews: (Pick<
    Interview,
    'id' | 'job_id' | 'interview_date' | 'interview_type' | 'title' | 'format' | 'duration_minutes'
  > & { job_title: string; company_name: string })[];
  recentlyUpdated: Pick<
    JobListItem,
    | 'id'
    | 'job_title'
    | 'company_name'
    | 'location'
    | 'applied_status'
    | 'applied_date'
    | 'salary_min'
    | 'salary_max'
    | 'salary_period'
    | 'updated_at'
  >[];
}

export interface JobStats {
  counts: Record<'All' | JobStatus, number>;
  appliedThisWeek: number;
  saved: { deadlinesNext7Days: number; plannedNext7Days: number };
  applied: { averageWaitDays: number | null; quietOver7Days: number };
  interviewing: { interviewsNext7Days: number; nextInterviewAt: ISODateTime | null };
  offer: { highestSalary: number | null; firstRespondBy: ISODate | null };
  rejected: { byStage: { stage: string; count: number }[] };
  withdrawn: { thisQuarter: number; afterInterviews: number };
}

export interface SearchResults {
  jobs: { id: string; job_title: string; applied_status: JobStatus; location: string | null; company_name: string }[];
  companies: { id: string; company_name: string; industry: string | null; location: string | null; job_count: number }[];
  notes: { id: string; job_id: string; note: string; created_at: ISODateTime; job_title: string; company_name: string }[];
  contacts: {
    id: string;
    name: string;
    role: ContactRole | null;
    job_title: string | null;
    email: string | null;
    company_name: string;
  }[];
}

/** Writable job fields (POST /jobs, PATCH /jobs/:id) */
export type JobInput = Partial<
  Pick<
    Job,
    | 'company_id'
    | 'job_title'
    | 'job_description'
    | 'job_url'
    | 'job_source'
    | 'applied_status'
    | 'planned_apply_date'
    | 'applied_date'
    | 'deadline'
    | 'location'
    | 'work_arrangement'
    | 'job_type'
    | 'salary_min'
    | 'salary_max'
    | 'salary_period'
    | 'offer_respond_by'
    | 'withdrawal_reason'
    | 'rejection_stage'
    | 'cover_letter'
  >
>;

export type CompanyInput = Partial<Omit<Company, 'id'>>;
export type ContactInput = Partial<Omit<Contact, 'id'>>;
export type InterviewInput = Partial<Omit<Interview, 'id' | 'job_id'>>;

/** PUT /api/jobs/:id/cover-letter/file */
export interface CoverLetterUploadResult {
  file: { name: string; size: number; content_type: string };
  /** The file's text, or null when none could be read (e.g. a scanned PDF). */
  extracted_text: string | null;
  /** True when the job's letter text was empty and now holds the file's text. */
  cover_letter_filled: boolean;
}
