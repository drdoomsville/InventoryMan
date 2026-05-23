-- Test-only helper: wipes app rows without restarting Supabase containers,
-- which is what `supabase db reset` does. Integration tests call this between
-- files to get isolation 60x faster than db reset, and without the auth
-- container 502s that follow every container restart.
--
-- SECURITY DEFINER so the function runs as postgres (the matview owner,
-- needed for REFRESH; and bypasses our REVOKE on stock_transactions). It
-- uses TRUNCATE rather than DELETE because the `authenticator` role
-- preloads the `safeupdate` extension, which blocks DELETE without a WHERE
-- clause even inside SECURITY DEFINER (safeupdate is a session-level hook,
-- not role-level). TRUNCATE is not intercepted.
--
-- waste_reasons is intentionally left intact — it's seeded once by
-- supabase/seed.sql and tests expect it present.
CREATE OR REPLACE FUNCTION reset_app_state() RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  TRUNCATE
    stock_transactions,
    recount_lines,
    recounts,
    batches,
    recipe_components,
    recipes,
    unit_conversions,
    items,
    suppliers,
    profiles
    RESTART IDENTITY CASCADE;
  REFRESH MATERIALIZED VIEW CONCURRENTLY item_stock;
END $$;

GRANT EXECUTE ON FUNCTION reset_app_state() TO service_role;
