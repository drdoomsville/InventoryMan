import { describe, it, expect } from "vitest";
import { rollupCost } from "@/domain/recipe/cost-rollup";

describe("rollupCost", () => {
  it("computes per-unit cost from raw inputs", () => {
    const recipes = new Map([
      ["marinara", { yieldQty: 5, yieldUnit: "L",
        components: [
          { childItemId: "tomato", qty: 2, unit: "kg" },
          { childItemId: "garlic", qty: 0.1, unit: "kg" },
        ] }],
    ]);
    const rawCostCents = new Map([["tomato", 200n], ["garlic", 1000n]]);
    const result = rollupCost("marinara", recipes, rawCostCents);
    expect(result.perYieldUnitCents).toBe(100n);
  });
  it("recursively rolls up nested recipes", () => {
    const recipes = new Map([
      ["sauce", { yieldQty: 1, yieldUnit: "L",
        components: [{ childItemId: "tomato", qty: 1, unit: "kg" }] }],
      ["dish", { yieldQty: 1, yieldUnit: "plate",
        components: [{ childItemId: "sauce", qty: 0.2, unit: "L" }] }],
    ]);
    const raw = new Map([["tomato", 200n]]);
    expect(rollupCost("dish", recipes, raw).perYieldUnitCents).toBe(40n);
  });
});
