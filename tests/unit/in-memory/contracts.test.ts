import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { Item } from "@/domain/item/item";
import { Transaction } from "@/domain/transaction/transaction";

describe("InMemoryItemRepository", () => {
  let repo: InMemoryItemRepository;
  beforeEach(() => { repo = new InMemoryItemRepository(); });
  it("save then findById", async () => {
    await repo.save(Item.create({ id: "i1", name: "X", category: "raw", unit: "g" }));
    const got = await repo.findById("i1");
    expect(got?.name).toBe("X");
  });
});

describe("InMemoryTransactionLedger", () => {
  it("on-hand = sum of qtyDelta", async () => {
    const l = new InMemoryTransactionLedger();
    await l.append([
      Transaction.create({ id: "t1", itemId: "i1", txnType: "purchase", qtyDelta: 10, performedBy: "u", performedAt: "2026-05-20T10:00:00Z" }),
      Transaction.create({ id: "t2", itemId: "i1", txnType: "waste", qtyDelta: -3, performedBy: "u", performedAt: "2026-05-20T11:00:00Z" }),
    ]);
    const txns = await l.forItem("i1");
    expect(txns.reduce((s, t) => s + t.qtyDelta, 0)).toBe(7);
  });
});
