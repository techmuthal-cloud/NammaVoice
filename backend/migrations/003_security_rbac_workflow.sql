CREATE TABLE IF NOT EXISTS operators (
  id UUID PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('officer', 'moderator', 'admin')),
  department_id TEXT,
  jurisdiction_city TEXT,
  disabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS operator_sessions (
  id UUID PRIMARY KEY,
  operator_id UUID NOT NULL REFERENCES operators(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS assigned_operator_id UUID;

ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS assigned_department TEXT;

ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS service_deadline_at TIMESTAMPTZ;

ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS escalated_at TIMESTAMPTZ;

ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS reopen_reason TEXT;

ALTER TABLE complaints
  ADD COLUMN IF NOT EXISTS recovery_hash TEXT;

ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS actor_id TEXT;

ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS actor_role TEXT;
