ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE problems ADD COLUMN IF NOT EXISTS time_limit_ms INTEGER NOT NULL DEFAULT 2000 CHECK (time_limit_ms BETWEEN 100 AND 5000);
ALTER TABLE problems ADD COLUMN IF NOT EXISTS memory_limit_mb INTEGER NOT NULL DEFAULT 256 CHECK (memory_limit_mb BETWEEN 32 AND 512);
ALTER TABLE problems ADD COLUMN IF NOT EXISTS publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published', 'archived'));
-- Preserve historical records, while preventing client-calculated results from scoring.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS contest_id TEXT REFERENCES contests(id) ON DELETE RESTRICT;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS request_id TEXT;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS judge_payload JSONB;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS lease_token UUID;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS lease_until TIMESTAMPTZ;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS available_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS diagnostic TEXT NOT NULL DEFAULT '';
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS submission_request_key ON submissions(user_id, request_id);
CREATE INDEX IF NOT EXISTS submission_queue ON submissions(available_at, id) WHERE judge_payload IS NOT NULL AND completed_at IS NULL;
CREATE INDEX IF NOT EXISTS submission_verified_history ON submissions(user_id, problem_id, created_at) WHERE verified;
ALTER TABLE contest_submissions ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE contest_submissions ADD COLUMN IF NOT EXISTS submission_id BIGINT UNIQUE REFERENCES submissions(id);
CREATE TABLE IF NOT EXISTS code_drafts (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  problem_id TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('c', 'cpp', 'python')),
  code TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(user_id, problem_id, language)
);
-- Existing cases remain private until an administrator explicitly labels samples.
UPDATE problems SET publication_status = 'draft' WHERE jsonb_array_length(testcases) = 0;
ALTER TABLE contests ADD CONSTRAINT valid_contest_window CHECK (end_time > start_time) NOT VALID;
