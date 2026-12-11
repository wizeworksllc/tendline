-- 0021 The kind of each vendored service (VISIT-07)
--
-- A Regional Center's service code says how it is billed, not what the
-- consultant does. The kind (crisis, FBS, consulting, training) picks the
-- session note template a visit for that service is written on. It is set when
-- a service is added, and the tenant import fills it in for services that came
-- from settings files before this column existed. A service without a kind
-- can't have a note until Operations sets one.

ALTER TABLE app.vendor_services
  ADD COLUMN kind text CHECK (kind IN ('crisis', 'fbs', 'consulting', 'training'));
