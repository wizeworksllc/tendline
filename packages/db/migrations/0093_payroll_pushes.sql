-- PAY-03, PLAT-10: an exported pay period sent straight to the agency's payroll
-- provider (the payroll_direct add-on). One row per period, written once: the
-- pay period itself is locked when exported (0033), so the send is kept here.
-- Staff data only; the provider's reference lets the office find the batch.
CREATE TABLE app.payroll_pushes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  pay_period_id  uuid NOT NULL,
  provider       text NOT NULL CHECK (length(provider) BETWEEN 1 AND 60),
  reference      text NOT NULL CHECK (length(reference) BETWEEN 1 AND 200),
  lines          integer NOT NULL CHECK (lines >= 0),
  pushed_at      timestamptz NOT NULL DEFAULT now(),
  pushed_by      uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, pay_period_id),
  FOREIGN KEY (tenant_id, pay_period_id) REFERENCES app.pay_periods (tenant_id, id)
);
CALL platform.make_tenant_owned('app.payroll_pushes', 'SELECT, INSERT');

-- Closed to a portal session (0035).
CREATE POLICY portal_closed ON app.payroll_pushes AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
