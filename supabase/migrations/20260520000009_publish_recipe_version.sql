-- Atomic publish: deactivate current active recipe for parent_item_id, insert
-- the new recipe (active), and insert its components. The recipe_components
-- cycle trigger runs as part of the component inserts, so a cycle in the new
-- recipe rolls the entire RPC back.
CREATE OR REPLACE FUNCTION publish_recipe_version(
  p_parent_item_id uuid,
  p_recipe jsonb
) RETURNS uuid
  LANGUAGE plpgsql AS $$
DECLARE
  v_recipe_id uuid;
  v_component jsonb;
BEGIN
  UPDATE recipes
     SET is_active = false
   WHERE parent_item_id = p_parent_item_id
     AND is_active = true;

  INSERT INTO recipes (id, parent_item_id, version, is_active, yield_qty, yield_unit, created_by)
  VALUES (
    (p_recipe->>'id')::uuid,
    p_parent_item_id,
    (p_recipe->>'version')::integer,
    true,
    (p_recipe->>'yield_qty')::numeric,
    p_recipe->>'yield_unit',
    (p_recipe->>'created_by')::uuid
  )
  RETURNING id INTO v_recipe_id;

  FOR v_component IN SELECT * FROM jsonb_array_elements(p_recipe->'components') LOOP
    INSERT INTO recipe_components (recipe_id, child_item_id, qty, unit, sort_order)
    VALUES (
      v_recipe_id,
      (v_component->>'child_item_id')::uuid,
      (v_component->>'qty')::numeric,
      v_component->>'unit',
      COALESCE((v_component->>'sort_order')::integer, 0)
    );
  END LOOP;

  RETURN v_recipe_id;
END $$;

GRANT EXECUTE ON FUNCTION publish_recipe_version(uuid, jsonb) TO authenticated, service_role;
