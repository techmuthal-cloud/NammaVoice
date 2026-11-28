ALTER TABLE complaint_locations
  ADD COLUMN IF NOT EXISTS postal_code TEXT;

ALTER TABLE complaint_locations
  ADD COLUMN IF NOT EXISTS ward TEXT;

ALTER TABLE complaint_locations
  ADD COLUMN IF NOT EXISTS jurisdiction_status TEXT NOT NULL DEFAULT 'unknown';

ALTER TABLE authorities
  ADD COLUMN IF NOT EXISTS official_website TEXT;

ALTER TABLE authorities
  ADD COLUMN IF NOT EXISTS verification_source TEXT;

ALTER TABLE authorities
  ADD COLUMN IF NOT EXISTS verified_date TEXT;

ALTER TABLE authorities
  ADD COLUMN IF NOT EXISTS supported_submission_mode TEXT NOT NULL DEFAULT 'assisted';
