-- Concurrency-safe batch qty update: take a row lock with FOR UPDATE before
-- writing the new qty_remaining so concurrent FIFO consumers serialize on the
-- batch row instead of clobbering each other (lost-update prevention).
-- The CHECK constraint on batches.qty_remaining (0 <= remaining <= initial)
-- enforces the value range; this RPC is purely about locking, not validation.
CREATE OR REPLACE FUNCTION update_batch_qty(
  p_id uuid,
  p_new_remaining numeric
) RETURNS void
  LANGUAGE plpgsql AS $$
DECLARE
  v_exists boolean;
BEGIN
  SELECT true INTO v_exists FROM batches WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Batch % not found', p_id;
  END IF;

  UPDATE batches SET qty_remaining = p_new_remaining WHERE id = p_id;
END $$;

GRANT EXECUTE ON FUNCTION update_batch_qty(uuid, numeric) TO authenticated, service_role;
