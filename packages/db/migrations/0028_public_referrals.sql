-- 0028 The public referral form (REF-01, WEB-03)
--
-- A Service Coordinator sends a referral from the agency's website, with no
-- account. The form adds the city the person lives in and how soon the help is
-- needed. A referral may carry files, such as the authorization (POS): the
-- file is in object storage under tenants/<tenant_id>/, keyed by IDs only.
-- Files are never changed or removed by the app; they stay for the retention
-- period with the referral.

ALTER TABLE app.referrals
  ADD COLUMN city    text CHECK (char_length(city) BETWEEN 1 AND 80),
  ADD COLUMN urgency text CHECK (urgency IN ('week', 'month', 'planning'));

CREATE TABLE app.referral_files (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  referral_id   uuid NOT NULL,
  -- As sent, for the download name. Never part of the storage key.
  file_name     text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 200),
  content_type  text NOT NULL CHECK (content_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/heic')),
  size_bytes    integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 20971520),
  sha256        text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  blob_key      text NOT NULL,
  uploaded_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, blob_key),
  FOREIGN KEY (tenant_id, referral_id) REFERENCES app.referrals (tenant_id, id),
  CHECK (blob_key = 'tenants/' || tenant_id || '/referrals/' || referral_id || '/files/' || id)
);
CREATE INDEX referral_files_referral ON app.referral_files (tenant_id, referral_id);
CALL platform.make_tenant_owned('app.referral_files', 'SELECT, INSERT');
