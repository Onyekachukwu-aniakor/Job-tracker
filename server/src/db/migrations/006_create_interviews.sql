-- Owned through job_id: check ownership by joining to jobs.user_id.
CREATE TABLE interviews (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id         UUID NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  interview_date TIMESTAMPTZ NOT NULL,
  interview_type TEXT CHECK (interview_type IN ('Phone screen', 'Technical', 'Behavioural', 'Final', 'Other')),
  outcome        TEXT NOT NULL DEFAULT 'Pending' CHECK (outcome IN ('Pending', 'Passed', 'Failed'))
);

CREATE INDEX interviews_job_id_idx ON interviews (job_id);
