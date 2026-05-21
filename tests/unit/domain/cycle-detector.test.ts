import { describe, it, expect } from "vitest";
import { detectCycle } from "@/domain/recipe/cycle-detector";

describe("detectCycle", () => {
  it("returns null when acyclic", () => {
    const g = new Map([["sauce", ["tomato", "garlic"]], ["dish", ["sauce", "pasta"]]]);
    expect(detectCycle(g, "dish")).toBeNull();
  });
  it("detects self-cycle", () => {
    const g = new Map([["sauce", ["sauce"]]]);
    expect(detectCycle(g, "sauce")).toEqual(["sauce", "sauce"]);
  });
  it("detects indirect cycle", () => {
    const g = new Map([["a", ["b"]], ["b", ["c"]], ["c", ["a"]]]);
    expect(detectCycle(g, "a")).toEqual(["a", "b", "c", "a"]);
  });
});
