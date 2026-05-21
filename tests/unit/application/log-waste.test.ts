import { describe, it, expect } from "vitest";
import { LogWaste } from "@/application/log-waste";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryBatchRepository } from "../../fixtures/in-memory/batch-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { FixedClock } from "../../fixtures/in-memory/clock";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";
import { Item } from "@/domain/item/item";
import { Batch } from "@/domain/batch/batch";

describe("LogWaste", () => {
  it("raw item waste appends single negative txn", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g" }));
    items.setStock("flour", 1000);
    const ledger = new InMemoryTransactionLedger();
    const batches = new InMemoryBatchRepository();
    const uc = new LogWaste(items, batches, ledger, new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());

    const r = await uc.execute({ itemId: "flour", qty: 100, reasonCode: "spoilage", performedBy: "u" });
    expect(r._tag).toBe("ok");
    expect(ledger.txns).toHaveLength(1);
    expect(ledger.txns[0].qtyDelta).toBe(-100);
  });

  it("prep item waste consumes FIFO across batches", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "sauce", name: "Sauce", category: "prep", unit: "L", shelfLifeDays: 7 }));
    const batches = new InMemoryBatchRepository();
    await batches.save(Batch.create({ id: "b1", itemId: "sauce", prepDate: "2026-05-18", expiryDate: "2026-05-25", qtyInitial: 2, preppedBy: "u" }));
    await batches.save(Batch.create({ id: "b2", itemId: "sauce", prepDate: "2026-05-19", expiryDate: "2026-05-26", qtyInitial: 3, preppedBy: "u" }));
    const ledger = new InMemoryTransactionLedger();
    const uc = new LogWaste(items, batches, ledger, new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());

    const r = await uc.execute({ itemId: "sauce", qty: 4, reasonCode: "spoilage", performedBy: "u" });
    expect(r._tag).toBe("ok");
    expect(ledger.txns.map(t => [t.batchId, t.qtyDelta])).toEqual([["b1", -2], ["b2", -2]]);
  });

  it("rejects unknown item", async () => {
    const items = new InMemoryItemRepository();
    const batches = new InMemoryBatchRepository();
    const ledger = new InMemoryTransactionLedger();
    const uc = new LogWaste(items, batches, ledger, new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());
    const r = await uc.execute({ itemId: "ghost", qty: 1, reasonCode: "spoilage", performedBy: "u" });
    expect(r._tag).toBe("err");
  });
});
