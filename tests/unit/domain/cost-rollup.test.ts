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
  it("rounds the per-unit cost half-up instead of truncating", () => {
    // total 99 cents over a yield of 2 = 49.5 -> 50 (old floor division gave 49).
    const recipes = new Map([
      ["x", { yieldQty: 2, yieldUnit: "ea", components: [{ childItemId: "raw", qty: 1, unit: "ea" }] }],
    ]);
    const result = rollupCost("x", recipes, new Map([["raw", 99n]]));
    expect(result.totalCents).toBe(99n);
    expect(result.perYieldUnitCents).toBe(50n);
  });
  it("handles a fractional yield without collapsing it to 1", () => {
    // 200 cents of input yielding 0.5 L -> 400 cents/L (old Math.round(0.5)=>1 gave 200).
    const recipes = new Map([
      ["concentrate", { yieldQty: 0.5, yieldUnit: "L", components: [{ childItemId: "tomato", qty: 1, unit: "kg" }] }],
    ]);
    expect(rollupCost("concentrate", recipes, new Map([["tomato", 200n]])).perYieldUnitCents).toBe(400n);
  });
});
