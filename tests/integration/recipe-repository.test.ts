import { describe, it, expect, beforeAll } from "vitest";
import { resetDb, createTestUser } from "./setup";
import { SupabaseRecipeRepository } from "@/infra/supabase/recipe-repository";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { Recipe } from "@/domain/recipe/recipe";
import { Item } from "@/domain/item/item";

describe("SupabaseRecipeRepository", () => {
  let ownerId: string;
  let itemA: string;
  let itemB: string;

  beforeAll(async () => {
    await resetDb();
    const owner = await createTestUser("owner", "Owner");
    ownerId = owner.id;
    const items = new SupabaseItemRepository();
    itemA = crypto.randomUUID();
    itemB = crypto.randomUUID();
    await items.save(
      Item.create({ id: itemA, name: "Sauce", category: "prep", unit: "g", shelfLifeDays: 3 })
    );
    await items.save(Item.create({ id: itemB, name: "Tomato", category: "raw", unit: "g" }));
  });

  it("publishVersion makes recipe active; findActiveByItem returns it with components", async () => {
    const repo = new SupabaseRecipeRepository();
    const r1 = Recipe.create({
      id: crypto.randomUUID(),
      parentItemId: itemA,
      version: 1,
      isActive: true,
      yieldQty: 10,
      yieldUnit: "g",
      createdBy: ownerId,
      components: [{ childItemId: itemB, qty: 1, unit: "g", sortOrder: 0 }],
    });
    await repo.publishVersion(itemA, r1);
    const active = await repo.findActiveByItem(itemA);
    expect(active).not.toBeNull();
    expect(active!.id).toBe(r1.id);
    expect(active!.version).toBe(1);
    expect(active!.components.length).toBe(1);
    expect(active!.components[0].childItemId).toBe(itemB);
    expect(active!.components[0].qty).toBe(1);
  });

  it("publishVersion deactivates the previous active recipe atomically", async () => {
    const repo = new SupabaseRecipeRepository();
    const v2 = Recipe.create({
      id: crypto.randomUUID(),
      parentItemId: itemA,
      version: 2,
      isActive: true,
      yieldQty: 12,
      yieldUnit: "g",
      createdBy: ownerId,
      components: [{ childItemId: itemB, qty: 2, unit: "g", sortOrder: 0 }],
    });
    await repo.publishVersion(itemA, v2);
    const active = await repo.findActiveByItem(itemA);
    expect(active!.id).toBe(v2.id);
    expect(active!.version).toBe(2);
  });

  it("DB cycle trigger rejects an A<->B publish even via the RPC", async () => {
    // Existing active state: itemA (parent) -> itemB (component).
    // Attempting to publish a recipe for itemB whose component is itemA forms a cycle.
    const repo = new SupabaseRecipeRepository();
    const cycle = Recipe.create({
      id: crypto.randomUUID(),
      parentItemId: itemB,
      version: 1,
      isActive: true,
      yieldQty: 1,
      yieldUnit: "g",
      createdBy: ownerId,
      components: [{ childItemId: itemA, qty: 1, unit: "g", sortOrder: 0 }],
    });
    await expect(repo.publishVersion(itemB, cycle)).rejects.toThrow(/cycle/i);

    // Confirm rollback: itemB has no active recipe; itemA's active recipe is still v2.
    const stillActive = await repo.findActiveByItem(itemA);
    expect(stillActive!.version).toBe(2);
    const itemBHasNoRecipe = await repo.findActiveByItem(itemB);
    expect(itemBHasNoRecipe).toBeNull();
  });

  it("buildGraph returns parent -> children for active recipes only", async () => {
    const repo = new SupabaseRecipeRepository();
    const graph = await repo.buildGraph();
    expect(graph.get(itemA)).toEqual([itemB]);
    expect(graph.has(itemB)).toBe(false);
  });
});
