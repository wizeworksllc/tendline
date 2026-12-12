-- CRISIS-02: the language the caller spoke, so the follow-up is in it.
-- Null on calls logged before this, and when nobody wrote it down. Like
-- every language column (0007), only the code's shape is checked.
ALTER TABLE app.crisis_calls
  ADD COLUMN caller_language text CHECK (caller_language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$');
