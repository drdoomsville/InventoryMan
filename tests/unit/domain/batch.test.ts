import { describe, it, expect } from "vitest";
import { Batch } from "@/domain/batch/batch";

describe("Batch", () => {
  it("creates with qty_remaining = qty_initial", () => {
    const b = Batch.create({
      id: "b1", itemId: "marinara", prepDate: "2026-05-20", expiryDate: "2026-05-27",
      qtyInitial: 5, preppedBy: "u1",
    });
    expect(b.qtyRemaining).toBe(5);
  });
  it("rejects expiry before prep date", () => {
    expect(() => Batch.create({
      id: "b2", itemId: "marinara", prepDate: "2026-05-20", expiryDate: "2026-05-19",
      qtyInitial: 5, preppedBy: "u1",
    })).toThrow(/expiry/);
  });
  it("consume reduces remaining", () => {
    const b = Batch.create({
      id: "b3", itemId: "marinara", prepDate: "2026-05-20", expiryDate: "2026-05-27",
      qtyInitial: 5, preppedBy: "u1",
    });
    const after = b.consume(3);
    expect(after.qtyRemaining).toBe(2);
  });
  it("consume rejects over-draw", () => {
    const b = Batch.create({
      id: "b4", itemId: "marinara", prepDate: "2026-05-20", expiryDate: "2026-05-27",
      qtyInitial: 5, preppedBy: "u1",
    });
    expect(() => b.consume(6)).toThrow(/insufficient/i);
  });
});
