import { describe, it, expect } from "vitest";
import { SuggestReorder } from "@/application/suggest-reorder";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { Item } from "@/domain/item/item";

describe("SuggestReorder", () => {
  it("returns suggestions grouped by supplier", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({
      id: "flour", name: "Flour", category: "raw", unit: "g",
      preferredSupplierId: "sysco", reorderMin: 5, reorderMax: 20,
    }));
    items.setStock("flour", 2);
    const uc = new SuggestReorder(items);
    const r = await uc.execute();
    expect(r._tag).toBe("ok");
    if (r._tag === "ok") {
      expect(r.value).toEqual([{ supplierId: "sysco", lines: [{ itemId: "flour", qty: 18 }] }]);
    }
  });

  it("omits items at or above reorderMin", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({
      id: "salt", name: "Salt", category: "raw", unit: "g",
      preferredSupplierId: "sysco", reorderMin: 1, reorderMax: 5,
    }));
    items.setStock("salt", 4);
    const uc = new SuggestReorder(items);
    const r = await uc.execute();
    expect(r._tag).toBe("ok");
    if (r._tag === "ok") expect(r.value).toEqual([]);
  });

  it("groups multiple low items under the same supplier", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({
      id: "flour", name: "Flour", category: "raw", unit: "g",
      preferredSupplierId: "sysco", reorderMin: 5, reorderMax: 20,
    }));
    items.setStock("flour", 3);
    await items.save(Item.create({
      id: "oil", name: "Oil", category: "raw", unit: "L",
      preferredSupplierId: "us-foods", reorderMin: 2, reorderMax: 10,
    }));
    items.setStock("oil", 0);
    await items.save(Item.create({
      id: "sugar", name: "Sugar", category: "raw", unit: "g",
      preferredSupplierId: "sysco", reorderMin: 2, reorderMax: 8,
    }));
    items.setStock("sugar", 1);
    const uc = new SuggestReorder(items);
    const r = await uc.execute();
    expect(r._tag).toBe("ok");
    if (r._tag === "ok") {
      const sysco = r.value.find(s => s.supplierId === "sysco");
      const usFoods = r.value.find(s => s.supplierId === "us-foods");
      expect(sysco?.lines).toEqual([
        { itemId: "flour", qty: 17 },
        { itemId: "sugar", qty: 7 },
      ]);
      expect(usFoods?.lines).toEqual([{ itemId: "oil", qty: 10 }]);
    }
  });
});
