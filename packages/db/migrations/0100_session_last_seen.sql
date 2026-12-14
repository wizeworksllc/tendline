-- PLAT-01 automatic logoff (hipaa-compliance.md): when a sign-in was last used.
-- The API ends a web session that has gone 15 minutes without use.

ALTER TABLE auth.session ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now();
