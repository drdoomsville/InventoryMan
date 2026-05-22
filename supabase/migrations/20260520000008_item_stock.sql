CREATE MATERIALIZED VIEW item_stock AS
SELECT i.id AS item_id,
       COALESCE(SUM(st.qty_delta), 0) AS on_hand,
       MAX(st.performed_at) AS last_movement
FROM items i
LEFT JOIN stock_transactions st ON st.item_id = i.id
WHERE i.archived = false
GROUP BY i.id;

CREATE UNIQUE INDEX item_stock_pk ON item_stock(item_id);

-- Supabase default privileges grant ALL on new matviews to anon/authenticated/
-- service_role; revoke then grant only what we want.
REVOKE ALL ON item_stock FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON item_stock TO authenticated, service_role;

-- SECURITY DEFINER + locked search_path so the trigger runs as postgres (the
-- matview owner). REFRESH MATERIALIZED VIEW requires ownership, and the
-- caller is service_role/authenticated, which would otherwise hit
-- "permission denied for materialized view item_stock".
CREATE OR REPLACE FUNCTION refresh_item_stock() RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY item_stock;
  RETURN NULL;
END $$;

CREATE TRIGGER refresh_item_stock_on_txn
  AFTER INSERT ON stock_transactions
  FOR EACH STATEMENT EXECUTE FUNCTION refresh_item_stock();
