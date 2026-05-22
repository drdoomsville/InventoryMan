import { describe, it, expect, beforeAll } from "vitest";
import { resetDb, createTestUser } from "./setup";
import { SupabaseTransactionLedger } from "@/infra/supabase/transaction-ledger";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { Transaction } from "@/domain/transaction/transaction";
import { Item } from "@/domain/item/item";

describe("SupabaseTransactionLedger", () => {
  let leadId: string;
  let itemId: string;

  beforeAll(async () => {
    await resetDb();
    const lead = await createTestUser("lead", "Lead Cook");
    leadId = lead.id;
    const items = new SupabaseItemRepository();
    itemId = crypto.randomUUID();
    await items.save(Item.create({ id: itemId, name: "Flour", category: "raw", unit: "kg" }));
  });

  it("append inserts a batch of txns and item_stock matview reflects on_hand", async () => {
    const ledger = new SupabaseTransactionLedger();
    const items = new SupabaseItemRepository();

    const purchase = Transaction.create({
      id: crypto.randomUUID(),
      itemId,
      txnType: "purchase",
      qtyDelta: 10,
      unitCostCents: 500n,
      performedBy: leadId,
      performedAt: "2026-05-22T10:00:00Z",
    });
    const waste = Transaction.create({
      id: crypto.randomUUID(),
      itemId,
      txnType: "waste",
      qtyDelta: -3,
      reasonCode: "spoilage",
      performedBy: leadId,
      performedAt: "2026-05-22T11:00:00Z",
    });

    await ledger.append([purchase, waste]);

    // Trigger refresh_item_stock fires synchronously inside the INSERT
    // statement, so on_hand is up-to-date as soon as append() returns —
    // no async wait needed despite REFRESH MATERIALIZED VIEW CONCURRENTLY.
    expect(await items.onHand(itemId)).toBe(7);
  });

  it("forItem returns txns in ascending performed_at order", async () => {
    const ledger = new SupabaseTransactionLedger();
    const txns = await ledger.forItem(itemId);
    expect(txns.length).toBe(2);
    expect(txns[0].txnType).toBe("purchase");
    expect(txns[1].txnType).toBe("waste");
    expect(txns[0].qtyDelta).toBe(10);
    expect(txns[1].qtyDelta).toBe(-3);
  });

  it("forItem respects the `since` filter", async () => {
    const ledger = new SupabaseTransactionLedger();
    const txns = await ledger.forItem(itemId, "2026-05-22T10:30:00Z");
    expect(txns.length).toBe(1);
    expect(txns[0].txnType).toBe("waste");
  });

  it("unitCostCentsFor returns the most recent purchase price", async () => {
    const ledger = new SupabaseTransactionLedger();
    expect(await ledger.unitCostCentsFor(itemId)).toBe(500n);

    // A newer purchase at a different cost should win.
    await ledger.append([
      Transaction.create({
        id: crypto.randomUUID(),
        itemId,
        txnType: "purchase",
        qtyDelta: 5,
        unitCostCents: 750n,
        performedBy: leadId,
        performedAt: "2026-05-23T09:00:00Z",
      }),
    ]);
    expect(await ledger.unitCostCentsFor(itemId)).toBe(750n);
  });

  it("unitCostCentsFor returns null when no purchases have unit_cost", async () => {
    const ledger = new SupabaseTransactionLedger();
    const items = new SupabaseItemRepository();
    const coldItem = crypto.randomUUID();
    await items.save(Item.create({ id: coldItem, name: "ColdItem", category: "raw", unit: "g" }));
    expect(await ledger.unitCostCentsFor(coldItem)).toBeNull();
  });

  it("append([]) is a no-op (does not throw)", async () => {
    const ledger = new SupabaseTransactionLedger();
    await expect(ledger.append([])).resolves.toBeUndefined();
  });
});
