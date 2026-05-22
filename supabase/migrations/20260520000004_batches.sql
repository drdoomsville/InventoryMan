CREATE TABLE batches (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id           uuid NOT NULL REFERENCES items,
  prep_date         date NOT NULL,
  expiry_date       date NOT NULL,
  qty_initial       numeric NOT NULL CHECK (qty_initial > 0),
  qty_remaining     numeric NOT NULL,
  prepped_by        uuid NOT NULL REFERENCES profiles(user_id),
  recipe_id_used    uuid REFERENCES recipes,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (qty_remaining >= 0 AND qty_remaining <= qty_initial),
  CHECK (expiry_date >= prep_date)
);

CREATE INDEX batches_fifo_idx ON batches(item_id, prep_date)
  WHERE qty_remaining > 0;
