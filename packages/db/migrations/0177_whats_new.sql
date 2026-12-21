-- 0177 What's new and the release notes sent (REL-06, REL-18, D-115)
--
-- The notes themselves are files beside the code (packages/releases). The
-- database holds only who has read what, and where the notes were sent.

-- The newest release each person has read, in each app that has What's new.
-- Null until they open it. Their own row only, like the rest of the table (0032).
ALTER TABLE app.user_preferences
  ADD COLUMN read_release_staff text CHECK (read_release_staff ~ '^\d+\.\d+\.\d+$'),
  ADD COLUMN read_release_field text CHECK (read_release_field ~ '^\d+\.\d+\.\d+$');

-- REL-06: the notes of one release, sent to one agency. The address is someone
-- at the agency who runs the project, never a client's. Kept as sent.
CREATE TABLE platform.release_note_sends (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version   text NOT NULL CHECK (version ~ '^\d+\.\d+\.\d+$'),
  tenant_id uuid NOT NULL REFERENCES platform.tenants (id),
  email     text NOT NULL CHECK (email = lower(email) AND length(email) BETWEEN 3 AND 254),
  sent_by   uuid NOT NULL REFERENCES platform.operators (id),
  sent_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX release_note_sends_newest ON platform.release_note_sends (sent_at DESC);
GRANT SELECT, INSERT ON platform.release_note_sends TO tendline_rw;
ALTER TABLE platform.release_note_sends ENABLE ROW LEVEL SECURITY;
CREATE POLICY operator_read ON platform.release_note_sends FOR SELECT TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_send ON platform.release_note_sends FOR INSERT TO tendline_rw
  WITH CHECK (sent_by = platform.acting_operator());

ALTER TABLE platform.operator_events DROP CONSTRAINT operator_events_action_check;
ALTER TABLE platform.operator_events ADD CONSTRAINT operator_events_action_check CHECK (action IN (
  'tenant_created', 'tenant_renamed', 'plan_changed', 'flag_changed', 'went_live',
  'domain_added', 'domain_verified', 'domain_checked', 'domain_steps_sent', 'domain_made_main', 'domain_removed',
  'owner_invited',
  'request_made', 'request_approved', 'request_declined', 'request_withdrawn', 'request_expired', 'access_ended',
  'restore_test_logged', 'walkthrough_answered',
  'usage_downloaded', 'release_notes_sent'));
