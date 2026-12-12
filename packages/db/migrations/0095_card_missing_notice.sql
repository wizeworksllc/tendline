-- VISIT-05: a check-in by hand because the card was missing or its code could
-- not be read tells Operations to reprint the client's card (user-flows.md,
-- flow 2, "Card missing"). The notice is about the visit and opens the client's
-- card page; it names the client only inside the app (PLAT-04).
ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (
  'authorization_ending', 'authorization_units_low', 'credential_expiring',
  'referral_due_soon', 'referral_overdue', 'visit_sent_back', 'card_inactive_scan',
  'card_far_scans', 'records_due', 'content_reminder', 'content_published',
  'card_reprint_needed'));
