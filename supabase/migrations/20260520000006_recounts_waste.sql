-- recounts
CREATE TABLE recounts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at      timestamptz NOT NULL DEFAULT now(),
  completed_at    timestamptz,
  performed_by    uuid NOT NULL REFERENCES profiles(user_id),
  signed_off_by   uuid REFERENCES profiles(user_id),
  notes           text
);

CREATE TABLE recount_lines (
  recount_id      uuid REFERENCES recounts ON DELETE CASCADE,
  item_id         uuid NOT NULL REFERENCES items,
  system_qty      numeric NOT NULL,
  counted_qty     numeric NOT NULL,
  variance        numeric GENERATED ALWAYS AS (counted_qty - system_qty) STORED,
  variance_value  numeric,
  notes           text,
  PRIMARY KEY (recount_id, item_id)
);

-- waste reasons
CREATE TABLE waste_reasons (
  id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label  text NOT NULL UNIQUE,
  color  text
);
