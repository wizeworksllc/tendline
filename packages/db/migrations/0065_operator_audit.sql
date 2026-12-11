-- 0065 Operator audit log (TEN-06, TEN-10; D-32)
--
-- Every change an operator makes through the console API is one row here:
-- adding an agency, its name, plan and switches, its addresses, going live,
-- inviting an Owner, two-person requests and their decisions, ending support
-- access, logging a restore test and answering a walkthrough request.
--
-- What an operator does inside an agency under support access stays in that
-- agency's own app.audit_events, where its Owners read it. This log is the
-- console's own: the agency it was about, never client data. Detail holds
-- names of agencies, addresses, switch names, plans, request kinds and ids
-- only; free text (a request's reason) stays on the request it belongs to.
--
-- Append-only, like app.audit_events: a trigger refuses every update and
-- delete, including the owner's.

CREATE TABLE platform.operator_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  at          timestamptz NOT NULL DEFAULT now(),
  operator_id uuid NOT NULL REFERENCES platform.operators (id),
  action      text NOT NULL CHECK (action IN (
    'tenant_created', 'tenant_renamed', 'plan_changed', 'flag_changed', 'went_live',
    'domain_added', 'domain_verified', 'domain_made_main', 'domain_removed',
    'owner_invited',
    'request_made', 'request_approved', 'request_declined', 'access_ended',
    'restore_test_logged', 'walkthrough_answered')),
  -- The agency it was about; null for a platform-wide change (a restore test, a walkthrough).
  tenant_id   uuid REFERENCES platform.tenants (id),
  detail      jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(detail) = 'object')
);
CREATE INDEX operator_events_newest ON platform.operator_events (at DESC, id DESC);
CREATE INDEX operator_events_tenant ON platform.operator_events (tenant_id, at DESC);

CREATE TRIGGER operator_events_append_only
  BEFORE UPDATE OR DELETE ON platform.operator_events
  FOR EACH ROW EXECUTE FUNCTION app.reject_change();

GRANT SELECT, INSERT ON platform.operator_events TO tendline_rw;
ALTER TABLE platform.operator_events ENABLE ROW LEVEL SECURITY;
-- Every operator reads it (support too); a row is written only in the acting operator's name.
CREATE POLICY operator_read ON platform.operator_events FOR SELECT TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_log ON platform.operator_events FOR INSERT TO tendline_rw
  WITH CHECK (operator_id = platform.acting_operator());
