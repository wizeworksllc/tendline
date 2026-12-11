-- VISIT-02: one working card checked in far from the client's address again and
-- again (a copy of its code in use elsewhere) tells Operations. The notice names
-- the card only; the list reads the client's initials when shown.
ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (
  'authorization_ending', 'authorization_units_low', 'credential_expiring',
  'referral_due_soon', 'referral_overdue', 'visit_sent_back', 'card_inactive_scan',
  'card_far_scans'));
