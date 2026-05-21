import { describe, it, expect } from "vitest";
import { UnitConverter } from "@/domain/item/unit-conversion";

describe("UnitConverter", () => {
  const c = new UnitConverter([
    { itemId: "flour", from: "cup", to: "g", factor: 120 },
    { itemId: "flour", from: "tbsp", to: "g", factor: 8 },
  ]);
  it("converts using a registered factor", () => {
    expect(c.toCanonical("flour", 2, "cup", "g")).toBe(240);
  });
  it("returns input when units already match", () => {
    expect(c.toCanonical("flour", 5, "g", "g")).toBe(5);
  });
  it("throws on unknown conversion", () => {
    expect(() => c.toCanonical("flour", 1, "kg", "g")).toThrow(/no conversion/i);
  });
});
