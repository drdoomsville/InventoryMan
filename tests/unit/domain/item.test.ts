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
});
