CREATE TABLE IF NOT EXISTS guest_sessions (
  id UUID PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS complaint_categories (
  id TEXT PRIMARY KEY,
  label_en TEXT NOT NULL,
  label_kn TEXT NOT NULL,
  label_hi TEXT NOT NULL,
  default_authority_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS complaints (
  id UUID PRIMARY KEY,
  reference_id TEXT NOT NULL UNIQUE,
  session_id UUID NOT NULL REFERENCES guest_sessions(id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES complaint_categories(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  original_transcript TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL,
  urgency TEXT NOT NULL,
  status TEXT NOT NULL,
  submission_mode TEXT NOT NULL DEFAULT 'internal',
  reported_duration TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS complaint_locations (
  id UUID PRIMARY KEY,
  complaint_id UUID NOT NULL UNIQUE REFERENCES complaints(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  accuracy_meters INTEGER,
  address TEXT NOT NULL DEFAULT '',
  landmark TEXT NOT NULL DEFAULT '',
  city TEXT,
  district TEXT,
  state TEXT
);

CREATE TABLE IF NOT EXISTS complaint_status_history (
  id UUID PRIMARY KEY,
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  detail TEXT,
  actor_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS complaint_evidence (
  id UUID PRIMARY KEY,
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES guest_sessions(id) ON DELETE RESTRICT,
  original_name TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS authorities (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  department TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES complaint_categories(id),
  city TEXT,
  state TEXT,
  portal_url TEXT,
  verification_status TEXT NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS routing_rules (
  id UUID PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES complaint_categories(id),
  city TEXT,
  state TEXT,
  authority_id UUID NOT NULL REFERENCES authorities(id) ON DELETE CASCADE,
  submission_mode TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY,
  actor_type TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT,
  metadata_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY,
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_session_created
  ON complaints (session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_complaints_status
  ON complaints (status);

CREATE INDEX IF NOT EXISTS idx_complaints_category
  ON complaints (category_id);

CREATE INDEX IF NOT EXISTS idx_history_complaint_created
  ON complaint_status_history (complaint_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_routing_category
  ON routing_rules (category_id, priority ASC);
