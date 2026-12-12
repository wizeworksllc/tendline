-- CONTENT-07: a notice to each person an item is for, when it goes live. The
-- notice names the item only inside the app; the email digest says only how
-- many notices wait (PLAT-04).
ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (
  'authorization_ending', 'authorization_units_low', 'credential_expiring',
  'referral_due_soon', 'referral_overdue', 'visit_sent_back', 'card_inactive_scan',
  'card_far_scans', 'records_due', 'content_reminder', 'content_published'));
