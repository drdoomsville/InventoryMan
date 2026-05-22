import { describe, it, expect } from "vitest";
import { Item } from "@/domain/item/item";

describe("Item", () => {
  it("raw items have no shelf life by default", () => {
    const i = Item.create({ id: "i1", name: "Flour", category: "raw", unit: "g" });
    expect(i.shelfLifeDays).toBeNull();
    expect(i.archived).toBe(false);
  });
  it("prep items require shelfLifeDays > 0", () => {
    expect(() =>
      Item.create({ id: "i2", name: "Marinara", category: "prep", unit: "ml", shelfLifeDays: 0 })
    ).toThrow(/shelfLifeDays/);
  });
  it("rejects empty name", () => {
    expect(() => Item.create({ id: "i3", name: "", category: "raw", unit: "g" })).toThrow(/name/);
  });
  it("rejects reorderMax < reorderMin", () => {
    expect(() =>
      Item.create({ id: "i4", name: "Salt", category: "raw", unit: "g", reorderMin: 10, reorderMax: 5 })
    ).toThrow(/reorderMax/);
  });
  it("exposes id, name, category, unit, reorder bounds, preferredSupplierId via getters", () => {
    const i = Item.create({
      id: "i5",
      name: "Salt",
      category: "raw",
      unit: "g",
      preferredSupplierId: "sup1",
      reorderMin: 5,
      reorderMax: 50,
    });
    expect(i.id).toBe("i5");
    expect(i.name).toBe("Salt");
    expect(i.category).toBe("raw");
    expect(i.unit).toBe("g");
    expect(i.preferredSupplierId).toBe("sup1");
    expect(i.reorderMin).toBe(5);
    expect(i.reorderMax).toBe(50);
  });
});
