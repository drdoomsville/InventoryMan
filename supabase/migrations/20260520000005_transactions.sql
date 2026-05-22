CREATE TYPE txn_type AS ENUM (
  'purchase','prep_produced','prep_consumed','waste','sale','recount_adjust','transfer'
);

CREATE TABLE stock_transactions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id           uuid NOT NULL REFERENCES items,
  batch_id          uuid REFERENCES batches,
  txn_type          txn_type NOT NULL,
  qty_delta         numeric NOT NULL CHECK (qty_delta <> 0),
  unit_cost         numeric,
  supplier_id       uuid REFERENCES suppliers,
  reference_txn_id  uuid REFERENCES stock_transactions,
  reason_code       text,
  notes             text,
  performed_by      uuid NOT NULL REFERENCES profiles(user_id),
  performed_at      timestamptz NOT NULL DEFAULT now()
);

-- Append-only: revoke UPDATE and DELETE for all roles. Supabase grants
-- table privileges explicitly to anon/authenticated/service_role via default
-- privileges, so FROM PUBLIC alone leaves them in place.
REVOKE UPDATE, DELETE ON stock_transactions
  FROM PUBLIC, anon, authenticated, service_role;

CREATE INDEX stock_txn_item_time_idx ON stock_transactions(item_id, performed_at);
CREATE INDEX stock_txn_type_idx ON stock_transactions(txn_type, performed_at);
