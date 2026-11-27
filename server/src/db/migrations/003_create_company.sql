CREATE TABLE company (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  about        TEXT,
  website      TEXT,
  industry     TEXT,
  location     TEXT,

  -- Lets jobs and contacts reference (id, user_id) together, so a row can
  -- never point at a company that belongs to a different user.
  UNIQUE (id, user_id)
);

CREATE INDEX company_user_id_idx ON company (user_id);
