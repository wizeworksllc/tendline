-- VISIT-02: a scan of a turned-off card tells Operations at once. The notice
-- names the visit only; the list reads the client's initials when shown.
ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (
  'authorization_ending', 'authorization_units_low', 'credential_expiring',
  'referral_due_soon', 'referral_overdue', 'visit_sent_back', 'card_inactive_scan'));
