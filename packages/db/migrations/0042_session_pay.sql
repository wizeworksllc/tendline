-- 0042 Facility sessions in payroll (VISIT-10, PAY-01, PAY-02)
-- A done session is paid by its hours in the next pay export, like an approved
-- visit. Exporting stamps the session with the pay period, and the stamp never
-- changes after that.

ALTER TABLE app.facility_sessions ADD COLUMN pay_period_id uuid;
ALTER TABLE app.facility_sessions ADD CONSTRAINT facility_sessions_pay_period_fk
  FOREIGN KEY (tenant_id, pay_period_id) REFERENCES app.pay_periods (tenant_id, id);
-- Only a done session is paid.
ALTER TABLE app.facility_sessions ADD CONSTRAINT facility_sessions_paid_done
  CHECK (pay_period_id IS NULL OR status = 'done');
CREATE INDEX facility_sessions_unpaid ON app.facility_sessions (tenant_id, scheduled_start)
  WHERE status = 'done' AND pay_period_id IS NULL;

-- A paid session keeps the pay period it was paid in, and its times stay as paid.
CREATE FUNCTION app.session_pay_period_kept() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF OLD.pay_period_id IS NOT NULL AND (
      NEW.pay_period_id IS DISTINCT FROM OLD.pay_period_id
      OR NEW.check_in_at IS DISTINCT FROM OLD.check_in_at
      OR NEW.check_out_at IS DISTINCT FROM OLD.check_out_at
      OR NEW.status IS DISTINCT FROM OLD.status
    ) THEN
      RAISE EXCEPTION 'a paid session stays as it was paid' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END;
  $$;
CREATE TRIGGER session_pay_period_kept BEFORE UPDATE ON app.facility_sessions
  FOR EACH ROW EXECUTE FUNCTION app.session_pay_period_kept();
