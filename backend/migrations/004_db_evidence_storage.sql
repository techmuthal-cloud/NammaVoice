ALTER TABLE complaint_evidence
  ADD COLUMN IF NOT EXISTS content_base64 TEXT;
