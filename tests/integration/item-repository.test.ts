import { describe, it, expect, beforeAll } from "vitest";
import { resetDb, createTestUser } from "./setup";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { Item } from "@/domain/item/item";

describe("SupabaseItemRepository", () => {
  beforeAll(async () => {
    await resetDb();
    await createTestUser("owner", "Owner");
  });

  it("save then findById round-trips with all fields", async () => {
    const repo = new SupabaseItemRepository();
    const id = crypto.randomUUID();
    await repo.save(
      Item.create({
        id,
        name: "Flour",
        category: "raw",
        unit: "g",
        reorderMin: 5,
        reorderMax: 50,
      })
    );
    const got = await repo.findById(id);
    expect(got).not.toBeNull();
    expect(got!.name).toBe("Flour");
    expect(got!.category).toBe("raw");
    expect(got!.unit).toBe("g");
    expect(got!.reorderMin).toBe(5);
    expect(got!.reorderMax).toBe(50);
    expect(got!.archived).toBe(false);
  });

  it("findById returns null when missing", async () => {
    const repo = new SupabaseItemRepository();
    expect(await repo.findById(crypto.randomUUID())).toBeNull();
  });

  it("findAll excludes archived by default; includeArchived returns both", async () => {
    const repo = new SupabaseItemRepository();
    const active = Item.create({ id: crypto.randomUUID(), name: "Active-Item", category: "raw", unit: "g" });
    const archived = Item.create({
      id: crypto.randomUUID(),
      name: "Archived-Item",
      category: "raw",
      unit: "g",
      archived: true,
    });
    await repo.save(active);
    await repo.save(archived);

    const visible = await repo.findAll();
    const visibleNames = visible.map((i) => i.name);
    expect(visibleNames).toContain("Active-Item");
    expect(visibleNames).not.toContain("Archived-Item");

    const all = await repo.findAll({ includeArchived: true });
    const allNames = all.map((i) => i.name);
    expect(allNames).toContain("Active-Item");
    expect(allNames).toContain("Archived-Item");
  });

  it("onHand returns 0 for an item with no transactions", async () => {
    const repo = new SupabaseItemRepository();
    const id = crypto.randomUUID();
    await repo.save(Item.create({ id, name: "Untouched", category: "raw", unit: "g" }));
    expect(await repo.onHand(id)).toBe(0);
  });

  it("save then save again updates existing row", async () => {
    const repo = new SupabaseItemRepository();
    const id = crypto.randomUUID();
    await repo.save(Item.create({ id, name: "First Name", category: "raw", unit: "g" }));
    await repo.save(Item.create({ id, name: "Second Name", category: "raw", unit: "g" }));
    const got = await repo.findById(id);
    expect(got!.name).toBe("Second Name");
  });
});
