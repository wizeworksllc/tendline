-- 0184 Individual notes and service logs (D-127; VISIT-07, VISIT-09, VISIT-19,
-- VISIT-24, VISIT-25, APPR-01)
--
-- A visit's service log (the billable record) and an individual note (the
-- clinical record) are two things. Signing the note no longer submits the
-- visit: the visit has its own submitted_at and submitted_by. A note always
-- names its individual and may name a visit. It is a draft until its writer
-- submits it, then it never changes; a correction is an addendum.

-- The service log: who submitted the visit, and when.
ALTER TABLE app.visits
  ADD COLUMN submitted_at timestamptz,
  ADD COLUMN submitted_by uuid,
  ADD CONSTRAINT visits_submitted_by_fkey FOREIGN KEY (tenant_id, submitted_by) REFERENCES app.staff (tenant_id, id);

-- Visits submitted before today were submitted by signing their note: the newest signed version says when and by whom.
UPDATE app.visits v
   SET submitted_at = n.signed_at, submitted_by = n.signed_by
  FROM (SELECT DISTINCT ON (visit_id) visit_id, signed_at, signed_by
          FROM app.session_notes
         WHERE signed_at IS NOT NULL
         ORDER BY visit_id, version DESC) n
 WHERE n.visit_id = v.id AND v.status IN ('submitted', 'approved', 'billed', 'locked');
-- One submitted some other way (an import, a fix by hand) counts as sent by its consultant at check-out.
UPDATE app.visits
   SET submitted_at = coalesce(check_out_at, updated_at), submitted_by = staff_id
 WHERE submitted_at IS NULL AND status IN ('submitted', 'approved', 'billed', 'locked');

-- A note names the visit's own client: the foreign key checks both together.
ALTER TABLE app.visits ADD CONSTRAINT visits_tenant_id_id_client_id_key UNIQUE (tenant_id, id, client_id);

-- The note.
ALTER TABLE app.session_notes RENAME TO individual_notes;
ALTER TABLE app.individual_notes RENAME COLUMN signed_at TO submitted_at;
ALTER TABLE app.individual_notes RENAME COLUMN signed_by TO submitted_by;
ALTER TABLE app.individual_notes ADD COLUMN client_id uuid;
-- The lock on submitted notes would refuse this one-time copy, so it waits until the copy is done.
ALTER TABLE app.individual_notes DISABLE TRIGGER session_notes_keep;
UPDATE app.individual_notes n SET client_id = v.client_id FROM app.visits v WHERE v.id = n.visit_id;
ALTER TABLE app.individual_notes ENABLE TRIGGER session_notes_keep;
ALTER TABLE app.individual_notes
  ALTER COLUMN client_id SET NOT NULL,
  ALTER COLUMN visit_id DROP NOT NULL,
  DROP CONSTRAINT session_notes_tenant_id_visit_id_fkey,
  ADD CONSTRAINT individual_notes_client_fkey FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  ADD CONSTRAINT individual_notes_visit_fkey FOREIGN KEY (tenant_id, visit_id, client_id) REFERENCES app.visits (tenant_id, id, client_id);
ALTER INDEX app.session_notes_pkey RENAME TO individual_notes_pkey;
CREATE INDEX individual_notes_client ON app.individual_notes (tenant_id, client_id, created_at DESC);
CREATE INDEX individual_notes_writer ON app.individual_notes (tenant_id, created_by, created_at DESC);

-- VISIT-09: a submitted note is kept as it was submitted.
CREATE OR REPLACE FUNCTION app.keep_signed_note() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP = 'DELETE' OR OLD.submitted_at IS NOT NULL THEN
      RAISE EXCEPTION 'a submitted individual note is kept as it was submitted'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
ALTER TRIGGER session_notes_keep ON app.individual_notes RENAME TO individual_notes_keep;

-- A note follows its individual, as a visit does; a person also sees the note of a visit booked for them.
DROP POLICY client_scope ON app.individual_notes;
CREATE POLICY client_scope ON app.individual_notes AS RESTRICTIVE
  USING (app.client_is_own(client_id) OR (visit_id IS NOT NULL AND EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id)))
  WITH CHECK (app.client_is_own(client_id) OR (visit_id IS NOT NULL AND EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id)));

-- VISIT-25: an addendum, added under a submitted note by its writer. It is
-- submitted when it is saved, so it is never changed or removed.
CREATE TABLE app.note_addenda (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  note_id     uuid NOT NULL,
  body        text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 5000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid NOT NULL,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, note_id) REFERENCES app.individual_notes (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX note_addenda_note ON app.note_addenda (tenant_id, note_id, created_at);
CALL platform.make_tenant_owned('app.note_addenda', 'SELECT, INSERT');
CREATE POLICY client_scope ON app.note_addenda AS RESTRICTIVE
  USING (EXISTS (SELECT 1 FROM app.individual_notes n WHERE n.id = note_id))
  WITH CHECK (EXISTS (SELECT 1 FROM app.individual_notes n WHERE n.id = note_id));
CREATE POLICY portal_closed ON app.note_addenda AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

CREATE FUNCTION app.addendum_on_submitted_note() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM app.individual_notes n WHERE n.id = NEW.note_id AND n.submitted_at IS NOT NULL) THEN
      RAISE EXCEPTION 'an addendum goes under a submitted note' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER note_addenda_submitted BEFORE INSERT ON app.note_addenda
  FOR EACH ROW EXECUTE FUNCTION app.addendum_on_submitted_note();

-- DASH-03: the hours after check-out before a visit not yet submitted is late.
ALTER TABLE app.agency_settings RENAME COLUMN note_overdue_hours TO submit_overdue_hours;
