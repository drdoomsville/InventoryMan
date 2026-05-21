import { describe, it, expect } from "vitest";
import { computeVariances } from "@/domain/recount/variance-calculator";

describe("computeVariances", () => {
  it("variance = counted - system; emits adjustments only for non-zero variance", () => {
    const lines = [
      { itemId: "flour", systemQty: 10, countedQty: 9.5 },
      { itemId: "salt", systemQty: 2, countedQty: 2 },
      { itemId: "oil", systemQty: 4, countedQty: 5 },
    ];
    const adjustments = computeVariances(lines);
    expect(adjustments).toEqual([
      { itemId: "flour", delta: -0.5 },
      { itemId: "oil", delta: 1 },
    ]);
  });
});
