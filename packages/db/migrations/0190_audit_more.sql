-- 0190 More of what people do is in the audit logs (PLAT-03, TEN-06; D-165)
--
-- app.audit_events takes a sign-in that failed and a sign-out. A failed one
-- never holds what was typed: only whose account it was, when there is one.
-- platform.operator_events takes an operator's own sign-ins, opening an agency
-- under support access, and work on a course draft.

ALTER TABLE app.audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE app.audit_events ADD CONSTRAINT audit_events_action_check CHECK (action IN (
  'view', 'create', 'update', 'export', 'share', 'sign', 'sign_in', 'sign_in_failed', 'sign_out', 'break_glass'));

-- Added to the actions there are, whichever migration ran before this one.
DO $$
DECLARE kinds text[];
BEGIN
  SELECT array_agg(m[1]) INTO kinds
    FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') m
   WHERE c.conrelid = 'platform.operator_events'::regclass AND c.conname = 'operator_events_action_check';
  kinds := kinds || ARRAY['signed_in', 'sign_in_failed', 'signed_out', 'support_opened', 'course_edited'];
  ALTER TABLE platform.operator_events DROP CONSTRAINT operator_events_action_check;
  EXECUTE format('ALTER TABLE platform.operator_events ADD CONSTRAINT operator_events_action_check CHECK (action IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(k), ', ') FROM unnest(kinds) k));
END $$;
