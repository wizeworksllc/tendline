-- 0189 Miles and expenses stay open until they are paid (EXP-02, EXP-03, D-164)
-- They can be added, changed and deleted on any service log until its pay
-- period is exported. The API says who may; here the paid ones are locked.

-- An expense can be changed in place.
GRANT UPDATE ON app.visit_expenses TO tendline_rw;

-- A visit nobody checked into has no trip worked out: its miles are typed.
ALTER TABLE app.trips DROP CONSTRAINT trips_from_kind_check;
ALTER TABLE app.trips ADD CONSTRAINT trips_from_kind_check CHECK (from_kind IN ('home', 'visit', 'session', 'none', 'typed'));

-- A reason is for miles that differ from the worked-out ones. None are owed when none were worked out, or when none are claimed.
ALTER TABLE app.trips DROP CONSTRAINT trips_check1;
ALTER TABLE app.trips ADD CONSTRAINT trips_reason CHECK (
  edit_reason IS NOT NULL OR calculated_miles IS NULL OR claimed_miles = 0 OR claimed_miles = calculated_miles);

-- Miles and expenses on a paid visit are locked with it.
CREATE FUNCTION app.visit_cost_paid_locked() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  DECLARE
    cost record;
  BEGIN
    IF TG_OP = 'DELETE' THEN cost := OLD; ELSE cost := NEW; END IF;
    IF EXISTS (SELECT 1 FROM app.visits v WHERE v.tenant_id = cost.tenant_id AND v.id = cost.visit_id AND v.pay_period_id IS NOT NULL) THEN
      RAISE EXCEPTION 'the miles and expenses on a paid visit are locked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN cost;
  END;
  $$;
CREATE TRIGGER visit_expense_paid_locked BEFORE INSERT OR UPDATE OR DELETE ON app.visit_expenses
  FOR EACH ROW EXECUTE FUNCTION app.visit_cost_paid_locked();
-- Worked-out trips are made at check-out, before a visit can be paid. Typed ones can come at any time.
CREATE TRIGGER trip_paid_locked_new BEFORE INSERT ON app.trips
  FOR EACH ROW WHEN (NEW.from_kind = 'typed') EXECUTE FUNCTION app.visit_cost_paid_locked();
