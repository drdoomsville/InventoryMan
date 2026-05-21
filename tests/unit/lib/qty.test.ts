import { describe, it, expect } from "vitest";
import { qty, Qty } from "@/lib/qty";
import { money } from "@/lib/money";

describe("Qty", () => {
  it("adds without floating drift", () => {
    expect(qty("0.1").plus(qty("0.2")).toString()).toBe("0.3");
  });
  it("compares numerically", () => {
    expect(qty("5").gte(qty("5"))).toBe(true);
    expect(qty("4.9").gte(qty("5"))).toBe(false);
  });
});

describe("Money", () => {
  it("stores cents as bigint", () => {
    expect(money(12.34).cents).toBe(1234n);
    expect(money(12.34).format("USD")).toBe("$12.34");
  });
});
