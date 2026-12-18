-- 0166 Diagnoses on a client's record (CLIENT-09, D-89)
--
-- What a client has been diagnosed with, for the Profile tab of their record:
-- the diagnosis in words, its ICD-10 code when it is known, and the day it was
-- made. A referral already carried the coordinator's words (0057); accepting it
-- now puts them here, and the last statement does the same for the referrals
-- accepted before. A removed diagnosis is archived, not deleted.
-- The rows are client data: they follow the client's scope (0031), so the
-- crisis line does not read them, and they are closed to the portal (0035).

CREATE TABLE app.client_diagnoses (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id     uuid NOT NULL,
  name          text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 300),
  code          text CHECK (code ~ '^[A-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$'),
  diagnosed_on  date,
  archived_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
-- A diagnosis is on the record once.
CREATE UNIQUE INDEX client_diagnoses_current ON app.client_diagnoses (tenant_id, client_id, lower(name)) WHERE archived_at IS NULL;
CALL platform.make_tenant_owned('app.client_diagnoses', 'SELECT, INSERT, UPDATE');

CREATE POLICY client_scope ON app.client_diagnoses AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));
CREATE POLICY portal_closed ON app.client_diagnoses AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

INSERT INTO app.client_diagnoses (tenant_id, client_id, name)
SELECT DISTINCT ON (r.tenant_id, r.client_id, lower(trim(r.diagnosis))) r.tenant_id, r.client_id, trim(r.diagnosis)
FROM app.referrals r
WHERE r.status = 'accepted' AND r.client_id IS NOT NULL AND trim(coalesce(r.diagnosis, '')) <> '';
