CREATE TABLE recipes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_item_id  uuid NOT NULL REFERENCES items,
  version         integer NOT NULL,
  is_active       boolean NOT NULL DEFAULT false,
  yield_qty       numeric NOT NULL CHECK (yield_qty > 0),
  yield_unit      text NOT NULL,
  created_by      uuid NOT NULL REFERENCES profiles(user_id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_item_id, version)
);

CREATE UNIQUE INDEX one_active_recipe_per_item
  ON recipes(parent_item_id) WHERE is_active;

CREATE TABLE recipe_components (
  recipe_id     uuid REFERENCES recipes ON DELETE CASCADE,
  child_item_id uuid NOT NULL REFERENCES items,
  qty           numeric NOT NULL CHECK (qty > 0),
  unit          text NOT NULL,
  sort_order    integer NOT NULL DEFAULT 0,
  PRIMARY KEY (recipe_id, child_item_id)
);

-- Cycle-detection trigger: rejects any insert that would create a cycle
-- in the active-recipe graph.
CREATE OR REPLACE FUNCTION check_recipe_cycle() RETURNS trigger
  LANGUAGE plpgsql AS $$
DECLARE parent uuid;
BEGIN
  SELECT parent_item_id INTO parent FROM recipes WHERE id = NEW.recipe_id;
  -- Recursive CTE: starting from NEW.child_item_id, walk down active recipes;
  -- if we ever hit `parent`, it's a cycle.
  IF EXISTS (
    WITH RECURSIVE downstream AS (
      SELECT NEW.child_item_id AS node
      UNION
      SELECT rc.child_item_id
      FROM downstream d
      JOIN recipes r ON r.parent_item_id = d.node AND r.is_active
      JOIN recipe_components rc ON rc.recipe_id = r.id
    )
    SELECT 1 FROM downstream WHERE node = parent
  ) THEN
    RAISE EXCEPTION 'Recipe cycle detected involving item %', parent;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER recipe_components_no_cycle
  BEFORE INSERT OR UPDATE ON recipe_components
  FOR EACH ROW EXECUTE FUNCTION check_recipe_cycle();
