CREATE TABLE jobs (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  company_id             UUID NOT NULL,
  job_title              TEXT NOT NULL,
  job_description        TEXT,
  job_url                TEXT,
  job_source             TEXT CHECK (job_source IN ('Indeed', 'LinkedIn', 'Company website', 'Referral', 'Other')),
  applied_status         TEXT NOT NULL DEFAULT 'Saved'
                         CHECK (applied_status IN ('Saved', 'Applied', 'Interviewing', 'Offer', 'Rejected', 'Withdrawn')),
  planned_apply_date     DATE,
  applied_date           DATE,
  deadline               DATE,
  location               TEXT,
  work_arrangement       TEXT CHECK (work_arrangement IN ('Remote', 'Hybrid', 'Onsite')),
  job_type               TEXT CHECK (job_type IN ('Full-time', 'Part-time', 'Contract', 'Internship')),
  salary_min             INTEGER CHECK (salary_min >= 0),
  salary_max             INTEGER CHECK (salary_max >= 0),
  cover_letter           TEXT,
  cover_letter_file_name TEXT,
  cover_letter_file_path TEXT,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),

  CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max),

  -- The company must belong to the same user as the job.
  FOREIGN KEY (company_id, user_id) REFERENCES company (id, user_id) ON DELETE RESTRICT,

  -- Lets contacts reference (id, user_id) together.
  UNIQUE (id, user_id)
);

CREATE INDEX jobs_user_id_idx ON jobs (user_id);
CREATE INDEX jobs_company_id_idx ON jobs (company_id);
-- Dashboard "coming soon" lists: Saved jobs by deadline / planned apply date.
CREATE INDEX jobs_user_status_deadline_idx ON jobs (user_id, applied_status, deadline);
CREATE INDEX jobs_user_status_planned_idx ON jobs (user_id, applied_status, planned_apply_date);

-- Keep updated_at current on every update.
CREATE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER jobs_set_updated_at
  BEFORE UPDATE ON jobs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
