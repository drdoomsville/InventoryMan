CREATE TABLE suppliers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  contact     text,
  notes       text,
  archived    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE item_category AS ENUM ('raw', 'prep', 'finished', 'supply');

CREATE TABLE items (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku                   text UNIQUE,
  name                  text NOT NULL,
  category              item_category NOT NULL,
  unit                  text NOT NULL,
  preferred_supplier_id uuid REFERENCES suppliers,
  reorder_min           numeric,
  reorder_max           numeric,
  shelf_life_days       integer,
  archived              boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CHECK (reorder_max IS NULL OR reorder_min IS NULL OR reorder_max >= reorder_min),
  CHECK (category NOT IN ('prep','finished') OR shelf_life_days IS NOT NULL)
);

CREATE TABLE unit_conversions (
  item_id    uuid REFERENCES items ON DELETE CASCADE,
  from_unit  text NOT NULL,
  to_unit    text NOT NULL,
  factor     numeric NOT NULL CHECK (factor > 0),
  PRIMARY KEY (item_id, from_unit, to_unit)
);

CREATE INDEX items_active_idx ON items(category) WHERE archived = false;
