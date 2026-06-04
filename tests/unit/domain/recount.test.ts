import { describe, it, expect } from "vitest";
import { computeVariances } from "@/domain/recount/variance-calculator";
import { Recount } from "@/domain/recount/recount";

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

describe("Recount.complete", () => {
  const open = () => Recount.start({ id: "r1", startedAt: "2026-06-01T00:00:00Z", performedBy: "lead1" });

  it("completes an open recount with a sign-off", () => {
    const done = open().complete("2026-06-01T01:00:00Z", "owner1");
    expect(done.isComplete).toBe(true);
    expect(done.signedOffBy).toBe("owner1");
  });

  it("rejects completing an already-completed recount", () => {
    const done = open().complete("2026-06-01T01:00:00Z", "owner1");
    expect(() => done.complete("2026-06-01T02:00:00Z", "owner1")).toThrow(/already completed/i);
  });
});
