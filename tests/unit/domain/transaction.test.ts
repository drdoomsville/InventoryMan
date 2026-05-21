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
});
