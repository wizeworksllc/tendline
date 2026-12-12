-- CRISIS-02: the steps of the client's plan that were tried on a crisis call,
-- by title as the plan named them then, so a later plan version does not
-- change what the call record says. Empty on calls logged before this.
ALTER TABLE app.crisis_calls
  ADD COLUMN steps_used text[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(steps_used) <= 30);
