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
  it("exposes id, itemId, dates, preppedBy, recipeIdUsed, notes, isEmpty via getters", () => {
    const b = Batch.create({
      id: "b5",
      itemId: "marinara",
      prepDate: "2026-05-20",
      expiryDate: "2026-05-27",
      qtyInitial: 5,
      preppedBy: "u1",
      recipeIdUsed: "r1",
      notes: "made with care",
    });
    expect(b.id).toBe("b5");
    expect(b.itemId).toBe("marinara");
    expect(b.prepDate).toBe("2026-05-20");
    expect(b.expiryDate).toBe("2026-05-27");
    expect(b.qtyInitial).toBe(5);
    expect(b.preppedBy).toBe("u1");
    expect(b.recipeIdUsed).toBe("r1");
    expect(b.notes).toBe("made with care");
    expect(b.isEmpty).toBe(false);
    expect(b.consume(5).isEmpty).toBe(true);
  });
});
