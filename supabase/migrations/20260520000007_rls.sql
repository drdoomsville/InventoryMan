-- Enable RLS (one ALTER per table; ALTER TABLE does not accept a comma list)
ALTER TABLE items              ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipes            ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipe_components  ENABLE ROW LEVEL SECURITY;
ALTER TABLE batches            ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE recounts           ENABLE ROW LEVEL SECURITY;
ALTER TABLE recount_lines      ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE waste_reasons      ENABLE ROW LEVEL SECURITY;
ALTER TABLE unit_conversions   ENABLE ROW LEVEL SECURITY;

-- Recipes: owner only
CREATE POLICY recipes_owner_only ON recipes FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');
CREATE POLICY components_owner_only ON recipe_components FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');

-- Items: read all authenticated; write owner
CREATE POLICY items_read_all ON items FOR SELECT USING (true);
CREATE POLICY items_owner_write ON items FOR INSERT WITH CHECK (auth_role() = 'owner');
CREATE POLICY items_owner_update ON items FOR UPDATE USING (auth_role() = 'owner');

-- Suppliers: read all; write owner
CREATE POLICY suppliers_read_all ON suppliers FOR SELECT USING (true);
CREATE POLICY suppliers_owner_write ON suppliers FOR INSERT WITH CHECK (auth_role() = 'owner');
CREATE POLICY suppliers_owner_update ON suppliers FOR UPDATE USING (auth_role() = 'owner');

-- Batches: read all; write owner+lead+staff
CREATE POLICY batches_read_all ON batches FOR SELECT USING (true);
CREATE POLICY batches_write_staff ON batches FOR INSERT WITH CHECK (auth_role() IN ('owner','lead','staff'));
CREATE POLICY batches_update_staff ON batches FOR UPDATE USING (auth_role() IN ('owner','lead','staff'));

-- stock_transactions: INSERT only; recount_adjust restricted to owner+lead
CREATE POLICY txn_insert ON stock_transactions FOR INSERT WITH CHECK (
  auth_role() IN ('owner','lead','staff')
  AND (txn_type <> 'recount_adjust' OR auth_role() IN ('owner','lead'))
);

-- Recounts: owner+lead
CREATE POLICY recounts_lead_all ON recounts FOR ALL USING (auth_role() IN ('owner','lead')) WITH CHECK (auth_role() IN ('owner','lead'));
CREATE POLICY recount_lines_lead_all ON recount_lines FOR ALL USING (auth_role() IN ('owner','lead')) WITH CHECK (auth_role() IN ('owner','lead'));

-- Profiles: self-read; owner manages
CREATE POLICY profiles_self_read ON profiles FOR SELECT USING (user_id = auth.uid() OR auth_role() = 'owner');
CREATE POLICY profiles_owner_write ON profiles FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');

-- Waste reasons + unit conversions: read all; write owner
CREATE POLICY waste_reasons_read ON waste_reasons FOR SELECT USING (true);
CREATE POLICY waste_reasons_owner ON waste_reasons FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');
CREATE POLICY uconv_read ON unit_conversions FOR SELECT USING (true);
CREATE POLICY uconv_owner ON unit_conversions FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');

-- Safe view: nulls unit_cost for staff
CREATE OR REPLACE VIEW stock_transactions_safe
  WITH (security_invoker = false) AS
  SELECT id, item_id, batch_id, txn_type, qty_delta,
         CASE WHEN auth_role() = 'staff' THEN NULL ELSE unit_cost END AS unit_cost,
         supplier_id, reference_txn_id, reason_code, notes,
         performed_by, performed_at
  FROM stock_transactions;

-- Supabase default privileges grant ALL on new views to anon/authenticated/
-- service_role; revoke everything first, then grant only what we want.
REVOKE ALL ON stock_transactions_safe FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON stock_transactions_safe TO authenticated;

REVOKE SELECT ON stock_transactions FROM authenticated;
GRANT INSERT ON stock_transactions TO authenticated;
