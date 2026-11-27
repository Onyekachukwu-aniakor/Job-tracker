-- Fields shown in the UI designs (client/design/) that the first schema lacked.

-- ---------- jobs ----------
ALTER TABLE jobs
  ADD COLUMN salary_period     TEXT NOT NULL DEFAULT 'Year'
                               CHECK (salary_period IN ('Year', 'Month', 'Week', 'Day', 'Hour')),
  -- Offer: date the offer must be answered by.
  ADD COLUMN offer_respond_by  DATE,
  -- Withdrawn: why I stepped away.
  ADD COLUMN withdrawal_reason TEXT,
  -- Rejected: how far the process got before it ended.
  ADD COLUMN rejection_stage   TEXT
                               CHECK (rejection_stage IN ('Applied', 'Recruiter screen', 'First interview', 'Final round', 'Offer')),
  -- When applied_status last changed (drives "Closed"/"Withdrew" dates). Set by trigger.
  ADD COLUMN status_changed_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE jobs SET status_changed_at = created_at;

-- Replace the updated_at trigger function so it also stamps status changes.
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  IF TG_TABLE_NAME = 'jobs' AND NEW.applied_status IS DISTINCT FROM OLD.applied_status THEN
    NEW.status_changed_at = now();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE INDEX jobs_user_updated_idx ON jobs (user_id, updated_at DESC);

-- ---------- contacts ----------
ALTER TABLE contacts
  ADD COLUMN job_title      TEXT,
  ADD COLUMN phone          TEXT,
  ADD COLUMN last_contacted DATE,
  ADD COLUMN notes          TEXT;

ALTER TABLE contacts DROP CONSTRAINT contacts_role_check;
ALTER TABLE contacts ADD CONSTRAINT contacts_role_check
  CHECK (role IN ('Recruiter', 'Hiring manager', 'Referral', 'Interviewer', 'Other'));

-- ---------- interviews ----------
ALTER TABLE interviews
  ADD COLUMN title            TEXT, -- e.g. "Portfolio panel"
  ADD COLUMN format           TEXT CHECK (format IN ('Video', 'Phone', 'Onsite')),
  ADD COLUMN duration_minutes INTEGER CHECK (duration_minutes BETWEEN 1 AND 1440);

CREATE INDEX interviews_date_idx ON interviews (interview_date);
