import type { RecipeRepository } from "@/ports/recipe-repository";
import { Recipe } from "@/domain/recipe/recipe";
import { serviceRoleClient } from "./client";

export class SupabaseRecipeRepository implements RecipeRepository {
  private c = serviceRoleClient();

  async findById(id: string): Promise<Recipe | null> {
    const { data: r, error } = await this.c.from("recipes").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!r) return null;
    return this.hydrate(r);
  }

  async findActiveByItem(parentItemId: string): Promise<Recipe | null> {
    const { data: r, error } = await this.c
      .from("recipes")
      .select("*")
      .eq("parent_item_id", parentItemId)
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw error;
    if (!r) return null;
    return this.hydrate(r);
  }

  async save(recipe: Recipe): Promise<void> {
    const { error: re } = await this.c.from("recipes").upsert({
      id: recipe.id,
      parent_item_id: recipe.parentItemId,
      version: recipe.version,
      is_active: recipe.isActive,
      yield_qty: recipe.yieldQty,
      yield_unit: recipe.yieldUnit,
      created_by: recipe.createdBy,
    });
    if (re) throw re;

    const { error: de } = await this.c.from("recipe_components").delete().eq("recipe_id", recipe.id);
    if (de) throw de;

    if (recipe.components.length > 0) {
      const { error: ce } = await this.c.from("recipe_components").insert(
        recipe.components.map((c) => ({
          recipe_id: recipe.id,
          child_item_id: c.childItemId,
          qty: c.qty,
          unit: c.unit,
          sort_order: c.sortOrder,
        }))
      );
      if (ce) throw ce;
    }
  }

  async publishVersion(parentItemId: string, newRecipe: Recipe): Promise<void> {
    const { error } = await this.c.rpc("publish_recipe_version", {
      p_parent_item_id: parentItemId,
      p_recipe: {
        id: newRecipe.id,
        version: newRecipe.version,
        yield_qty: newRecipe.yieldQty,
        yield_unit: newRecipe.yieldUnit,
        created_by: newRecipe.createdBy,
        components: newRecipe.components.map((c) => ({
          child_item_id: c.childItemId,
          qty: c.qty,
          unit: c.unit,
          sort_order: c.sortOrder,
        })),
      },
    });
    if (error) throw error;
  }

  async buildGraph(): Promise<Map<string, string[]>> {
    const { data, error } = await this.c
      .from("recipes")
      .select("parent_item_id, recipe_components(child_item_id)")
      .eq("is_active", true);
    if (error) throw error;
    const graph = new Map<string, string[]>();
    for (const row of data) {
      const children = (row.recipe_components as Array<{ child_item_id: string }>).map(
        (c) => c.child_item_id
      );
      graph.set(row.parent_item_id, children);
    }
    return graph;
  }

  private async hydrate(r: {
    id: string;
    parent_item_id: string;
    version: number;
    is_active: boolean;
    yield_qty: string | number;
    yield_unit: string;
    created_by: string;
  }): Promise<Recipe> {
    const { data: comps, error } = await this.c
      .from("recipe_components")
      .select("*")
      .eq("recipe_id", r.id)
      .order("sort_order");
    if (error) throw error;
    return Recipe.create({
      id: r.id,
      parentItemId: r.parent_item_id,
      version: r.version,
      isActive: r.is_active,
      yieldQty: Number(r.yield_qty),
      yieldUnit: r.yield_unit,
      createdBy: r.created_by,
      components: comps.map((c) => ({
        childItemId: c.child_item_id,
        qty: Number(c.qty),
        unit: c.unit,
        sortOrder: c.sort_order,
      })),
    });
  }
}
