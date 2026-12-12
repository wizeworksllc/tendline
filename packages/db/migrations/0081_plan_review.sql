-- CLIENT-02: the optional supervisor review of a plan draft, before signatures.
-- The writer asks one co-worker who writes plans; the reviewer marks it reviewed
-- or sends it back with a note. A change to the draft after "reviewed" asks again.
ALTER TABLE app.plans
  ADD COLUMN reviewer_id     uuid,
  ADD COLUMN review_asked_by uuid,
  ADD COLUMN review_asked_at timestamptz,
  ADD COLUMN reviewed_at     timestamptz,
  ADD COLUMN review_note     text CHECK (char_length(review_note) <= 1000),
  ADD FOREIGN KEY (tenant_id, reviewer_id) REFERENCES app.staff (tenant_id, id),
  ADD FOREIGN KEY (tenant_id, review_asked_by) REFERENCES app.staff (tenant_id, id);

CREATE INDEX plans_reviewer_idx ON app.plans (tenant_id, reviewer_id) WHERE reviewer_id IS NOT NULL;
