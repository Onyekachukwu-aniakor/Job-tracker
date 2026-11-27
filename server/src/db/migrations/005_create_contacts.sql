CREATE TABLE contacts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  company_id UUID NOT NULL,
  job_id     UUID,
  name       TEXT NOT NULL,
  role       TEXT CHECK (role IN ('Recruiter', 'Hiring manager', 'Other')),
  email      TEXT,

  -- Company and job must belong to the same user as the contact.
  FOREIGN KEY (company_id, user_id) REFERENCES company (id, user_id) ON DELETE CASCADE,
  -- Deleting a job keeps the contact but unlinks it from that job.
  FOREIGN KEY (job_id, user_id) REFERENCES jobs (id, user_id) ON DELETE SET NULL (job_id)
);

CREATE INDEX contacts_user_id_idx ON contacts (user_id);
CREATE INDEX contacts_company_id_idx ON contacts (company_id);
CREATE INDEX contacts_job_id_idx ON contacts (job_id);
