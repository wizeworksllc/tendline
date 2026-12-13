-- PLAT-01 (D-59): a leaver's last day. The person works and signs in as usual
-- through that day; the worker switches them off when it ends. Only an active
-- person has one: switching someone off clears it.

ALTER TABLE app.staff ADD COLUMN leaves_on date;
ALTER TABLE app.staff ADD CONSTRAINT staff_leaves_on_active CHECK (leaves_on IS NULL OR active);
