import { describe, it, expect } from "vitest";
import { Recipe } from "@/domain/recipe/recipe";

describe("Recipe", () => {
  it("requires at least one component", () => {
    expect(() => Recipe.create({
      id: "r1", parentItemId: "marinara", version: 1, isActive: true,
      yieldQty: 5, yieldUnit: "L", createdBy: "u1", components: [],
    })).toThrow(/at least one component/);
  });
  it("rejects duplicate child items", () => {
    expect(() => Recipe.create({
      id: "r2", parentItemId: "marinara", version: 1, isActive: true,
      yieldQty: 5, yieldUnit: "L", createdBy: "u1",
      components: [
        { childItemId: "tomato", qty: 2, unit: "kg", sortOrder: 0 },
        { childItemId: "tomato", qty: 1, unit: "kg", sortOrder: 1 },
      ],
    })).toThrow(/duplicate/i);
  });
  it("rejects yield <= 0", () => {
    expect(() => Recipe.create({
      id: "r3", parentItemId: "marinara", version: 1, isActive: true,
      yieldQty: 0, yieldUnit: "L", createdBy: "u1",
      components: [{ childItemId: "tomato", qty: 2, unit: "kg", sortOrder: 0 }],
    })).toThrow(/yield/);
  });
  it("exposes every field via getters", () => {
    const r = Recipe.create({
      id: "r4",
      parentItemId: "marinara",
      version: 2,
      isActive: true,
      yieldQty: 5,
      yieldUnit: "L",
      createdBy: "u1",
      components: [{ childItemId: "tomato", qty: 2, unit: "kg", sortOrder: 0 }],
    });
    expect(r.id).toBe("r4");
    expect(r.parentItemId).toBe("marinara");
    expect(r.version).toBe(2);
    expect(r.isActive).toBe(true);
    expect(r.yieldQty).toBe(5);
    expect(r.yieldUnit).toBe("L");
    expect(r.createdBy).toBe("u1");
    expect(r.components.length).toBe(1);
  });
});
