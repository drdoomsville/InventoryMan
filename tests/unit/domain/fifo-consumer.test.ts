import { describe, it, expect } from "vitest";
import { consumeFifo } from "@/domain/batch/fifo-consumer";
import { Batch } from "@/domain/batch/batch";

describe("consumeFifo", () => {
  it("draws from oldest batch first, then next", () => {
    const b1 = Batch.create({ id: "b1", itemId: "x", prepDate: "2026-05-18", expiryDate: "2026-05-25", qtyInitial: 3, preppedBy: "u" });
    const b2 = Batch.create({ id: "b2", itemId: "x", prepDate: "2026-05-19", expiryDate: "2026-05-26", qtyInitial: 5, preppedBy: "u" });
    const { consumed, updated } = consumeFifo([b1, b2], 4);
    expect(consumed.map(c => [c.batchId, c.qty])).toEqual([["b1", 3], ["b2", 1]]);
    expect(updated.map(u => u.qtyRemaining)).toEqual([0, 4]);
  });
  it("throws when insufficient total stock", () => {
    const b1 = Batch.create({ id: "b1", itemId: "x", prepDate: "2026-05-18", expiryDate: "2026-05-25", qtyInitial: 2, preppedBy: "u" });
    expect(() => consumeFifo([b1], 5)).toThrow(/insufficient/i);
  });
  it("rejects non-positive (and NaN) amounts before touching any batch", () => {
    const b1 = Batch.create({ id: "b1", itemId: "x", prepDate: "2026-05-18", expiryDate: "2026-05-25", qtyInitial: 5, preppedBy: "u" });
    expect(() => consumeFifo([b1], 0)).toThrow(/> 0/);
    expect(() => consumeFifo([b1], -3)).toThrow(/> 0/);
    expect(() => consumeFifo([b1], Number.NaN)).toThrow(/> 0/);
  });
  it("breaks same-prep-date ties by earliest expiry (FEFO)", () => {
    // Same prep date; b-late expires later, b-soon sooner. Order is independent of input order.
    const bLate = Batch.create({ id: "b-late", itemId: "x", prepDate: "2026-05-20", expiryDate: "2026-05-30", qtyInitial: 3, preppedBy: "u" });
    const bSoon = Batch.create({ id: "b-soon", itemId: "x", prepDate: "2026-05-20", expiryDate: "2026-05-24", qtyInitial: 3, preppedBy: "u" });
    const { consumed } = consumeFifo([bLate, bSoon], 4);
    expect(consumed.map(c => c.batchId)).toEqual(["b-soon", "b-late"]);
  });
});
