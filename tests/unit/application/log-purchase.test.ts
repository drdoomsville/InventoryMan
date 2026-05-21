import { describe, it, expect, beforeEach } from "vitest";
import { LogPurchase } from "@/application/log-purchase";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { FixedClock } from "../../fixtures/in-memory/clock";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";
import { Item } from "@/domain/item/item";

describe("LogPurchase", () => {
  let items: InMemoryItemRepository;
  let ledger: InMemoryTransactionLedger;
  let uc: LogPurchase;

  beforeEach(async () => {
    items = new InMemoryItemRepository();
    ledger = new InMemoryTransactionLedger();
    uc = new LogPurchase(items, ledger, new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g" }));
  });

  it("appends a positive purchase txn with unit cost", async () => {
    const r = await uc.execute({ itemId: "flour", qty: 5000, unitCostCents: 200n, supplierId: "s1", performedBy: "u1" });
    expect(r._tag).toBe("ok");
    expect(ledger.txns).toHaveLength(1);
    expect(ledger.txns[0].qtyDelta).toBe(5000);
    expect(ledger.txns[0].unitCostCents).toBe(200n);
  });

  it("rejects unknown item", async () => {
    const r = await uc.execute({ itemId: "ghost", qty: 1, unitCostCents: 1n, supplierId: null, performedBy: "u1" });
    expect(r._tag).toBe("err");
  });
});
