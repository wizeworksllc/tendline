-- PORTAL-04: agency staff mark a facility contact as the house manager. On
-- the portal home a house manager sees how the facility's staff are doing
-- with their training on the residents they manage: each person's name,
-- done or not for each course, and when they last used the portal. Other
-- facility contacts see none of it.
ALTER TABLE app.client_contacts
  ADD COLUMN house_manager boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT client_contacts_house_manager CHECK (NOT house_manager OR relationship = 'facility');
