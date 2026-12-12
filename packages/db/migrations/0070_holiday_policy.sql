-- PLAT-07: what may be booked on a holiday. The agency's switch allows crisis
-- visits on holidays at all; each holiday is then crisis only (crisis visits
-- may be booked) or closed (nothing may be booked). Booking anything else on a
-- holiday asks first (NEEDS_OK); the Holidays page counts what breaks the rule.
ALTER TABLE app.agency_settings ADD COLUMN holiday_crisis_visits boolean NOT NULL DEFAULT true;
ALTER TABLE app.holidays ADD COLUMN policy text NOT NULL DEFAULT 'crisis_only' CHECK (policy IN ('crisis_only', 'closed'));
