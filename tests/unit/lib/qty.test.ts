import { describe, it, expect } from "vitest";
import { qty } from "@/lib/qty";
import { money, Money } from "@/lib/money";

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
  it("times keeps full bigint precision for integer multipliers", () => {
    // Above Number.MAX_SAFE_INTEGER (2^53): a Number round-trip would corrupt this.
    const big = new Money(9_007_199_254_740_993n);
    expect(big.times(3).cents).toBe(27_021_597_764_222_979n);
  });
  it("times rounds fractional multipliers half-up without float drift", () => {
    expect(new Money(100n).times(0.5).cents).toBe(50n);
    expect(new Money(101n).times(0.5).cents).toBe(51n); // 50.5 -> 51
  });
});
