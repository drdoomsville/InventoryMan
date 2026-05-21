import { describe, it, expect } from "vitest";
import { suggestReorder } from "@/domain/reorder/reorder-suggester";

describe("suggestReorder", () => {
  it("returns items below reorder_min grouped by supplier with target qty", () => {
    const items = [
      { id: "flour", name: "Flour", preferredSupplierId: "sysco", reorderMin: 5, reorderMax: 20, onHand: 3 },
      { id: "salt", name: "Salt", preferredSupplierId: "sysco", reorderMin: 1, reorderMax: 5, onHand: 4 },
      { id: "oil", name: "Oil", preferredSupplierId: "us-foods", reorderMin: 2, reorderMax: 10, onHand: 0 },
    ];
    const out = suggestReorder(items);
    expect(out).toEqual([
      { supplierId: "sysco", lines: [{ itemId: "flour", qty: 17 }] },
      { supplierId: "us-foods", lines: [{ itemId: "oil", qty: 10 }] },
    ]);
  });
});
