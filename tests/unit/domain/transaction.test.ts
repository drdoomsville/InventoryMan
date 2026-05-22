import { describe, it, expect } from "vitest";
import { Transaction } from "@/domain/transaction/transaction";

describe("Transaction", () => {
  it("purchase qtyDelta must be positive", () => {
    expect(() => Transaction.create({
      id: "t1", itemId: "flour", txnType: "purchase", qtyDelta: -1, performedBy: "u", performedAt: "2026-05-20T10:00:00Z",
    })).toThrow(/positive/);
  });
  it("waste qtyDelta must be negative", () => {
    expect(() => Transaction.create({
      id: "t2", itemId: "flour", txnType: "waste", qtyDelta: 5, performedBy: "u", performedAt: "2026-05-20T10:00:00Z",
    })).toThrow(/negative/);
  });
  it("recount_adjust can be any non-zero", () => {
    const t = Transaction.create({ id: "t3", itemId: "flour", txnType: "recount_adjust", qtyDelta: -2, performedBy: "u", performedAt: "2026-05-20T10:00:00Z" });
    expect(t.qtyDelta).toBe(-2);
  });
  it("exposes every field via getters", () => {
    const t = Transaction.create({
      id: "t4",
      itemId: "flour",
      batchId: "b1",
      txnType: "purchase",
      qtyDelta: 10,
      unitCostCents: 500n,
      supplierId: "s1",
      referenceTxnId: "tref",
      reasonCode: "stocked",
      notes: "bag of",
      performedBy: "u1",
      performedAt: "2026-05-22T10:00:00Z",
    });
    expect(t.id).toBe("t4");
    expect(t.itemId).toBe("flour");
    expect(t.batchId).toBe("b1");
    expect(t.txnType).toBe("purchase");
    expect(t.unitCostCents).toBe(500n);
    expect(t.supplierId).toBe("s1");
    expect(t.referenceTxnId).toBe("tref");
    expect(t.reasonCode).toBe("stocked");
    expect(t.notes).toBe("bag of");
    expect(t.performedBy).toBe("u1");
    expect(t.performedAt).toBe("2026-05-22T10:00:00Z");
  });
});
