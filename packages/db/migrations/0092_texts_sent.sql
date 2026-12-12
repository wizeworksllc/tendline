-- TEN-11, PLAT-10: one row per text message an agency sends, so the operator
-- console can count texts each month (each text costs money). No phone number
-- and no words: the count is all the console needs.
CREATE TABLE app.texts_sent (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  kind       text NOT NULL CHECK (kind IN ('sign_in_code')),
  sent_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id)
);
CREATE INDEX texts_sent_month ON app.texts_sent (tenant_id, sent_at);
CALL platform.make_tenant_owned('app.texts_sent', 'SELECT, INSERT');

-- Closed to a portal session (0035): the API writes these in the agency's scope.
CREATE POLICY portal_closed ON app.texts_sent AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
