import { describe, it, expect } from "vitest";
import { StartRecount } from "@/application/start-recount";
import { CompleteRecount } from "@/application/complete-recount";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryRecountRepository } from "../../fixtures/in-memory/recount-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { FixedClock } from "../../fixtures/in-memory/clock";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";
import { Item } from "@/domain/item/item";

describe("Recount flow", () => {
  it("start creates a recount; complete emits one recount_adjust txn per non-zero variance", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g" }));
    items.setStock("flour", 10);
    const recounts = new InMemoryRecountRepository();
    const ledger = new InMemoryTransactionLedger();
    const ids = new SeqIdGenerator();
    const clock = new FixedClock("2026-05-20T10:00:00Z");

    const start = new StartRecount(recounts, clock, ids);
    const s = await start.execute({ performedBy: "lead1" });
    expect(s._tag).toBe("ok");
    const recountId = s._tag === "ok" ? s.value.recountId : "";

    const complete = new CompleteRecount(items, recounts, ledger, clock, ids);
    const r = await complete.execute({
      recountId,
      signedOffBy: "owner",
      lines: [{ itemId: "flour", countedQty: 9 }],
    });
    expect(r._tag).toBe("ok");
    expect(ledger.txns).toHaveLength(1);
    expect(ledger.txns[0].txnType).toBe("recount_adjust");
    expect(ledger.txns[0].qtyDelta).toBe(-1);
  });

  it("zero-variance lines emit no transactions", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "salt", name: "Salt", category: "raw", unit: "g" }));
    items.setStock("salt", 5);
    const recounts = new InMemoryRecountRepository();
    const ledger = new InMemoryTransactionLedger();
    const ids = new SeqIdGenerator();
    const clock = new FixedClock("2026-05-20T10:00:00Z");

    const s = await new StartRecount(recounts, clock, ids).execute({ performedBy: "lead1" });
    const recountId = s._tag === "ok" ? s.value.recountId : "";
    const r = await new CompleteRecount(items, recounts, ledger, clock, ids).execute({
      recountId,
      signedOffBy: "owner",
      lines: [{ itemId: "salt", countedQty: 5 }],
    });
    expect(r._tag).toBe("ok");
    expect(ledger.txns).toHaveLength(0);
  });

  it("rejects completing an already-completed recount", async () => {
    const items = new InMemoryItemRepository();
    const recounts = new InMemoryRecountRepository();
    const ledger = new InMemoryTransactionLedger();
    const ids = new SeqIdGenerator();
    const clock = new FixedClock("2026-05-20T10:00:00Z");

    const s = await new StartRecount(recounts, clock, ids).execute({ performedBy: "lead1" });
    const recountId = s._tag === "ok" ? s.value.recountId : "";

    const uc = new CompleteRecount(items, recounts, ledger, clock, ids);
    await uc.execute({ recountId, signedOffBy: "owner", lines: [] });
    const again = await uc.execute({ recountId, signedOffBy: "owner", lines: [] });
    expect(again._tag).toBe("err");
  });
});
