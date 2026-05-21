import { describe, it, expect } from "vitest";
import { StockReport } from "@/application/reports/stock-report";
import { WasteReport } from "@/application/reports/waste-report";
import { CogsReport } from "@/application/reports/cogs-report";
import { VarianceReport } from "@/application/reports/variance-report";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryRecipeRepository } from "../../fixtures/in-memory/recipe-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { Item } from "@/domain/item/item";
import { Recipe } from "@/domain/recipe/recipe";
import { Transaction } from "@/domain/transaction/transaction";

describe("StockReport", () => {
  it("returns on-hand + alert flag for items below reorderMin", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g", reorderMin: 5 }));
    items.setStock("flour", 3);
    const r = await new StockReport(items).run();
    expect(r.rows[0]).toMatchObject({ itemId: "flour", name: "Flour", onHand: 3, reorderMin: 5, belowReorderMin: true });
  });

  it("belowReorderMin is false when stock >= reorderMin", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "salt", name: "Salt", category: "raw", unit: "g", reorderMin: 1 }));
    items.setStock("salt", 5);
    const r = await new StockReport(items).run();
    expect(r.rows[0].belowReorderMin).toBe(false);
  });
});

describe("WasteReport", () => {
  it("groups waste txns by (itemId, reasonCode), values via last purchase cost", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g" }));
    const ledger = new InMemoryTransactionLedger();
    await ledger.append([
      Transaction.create({ id: "p1", itemId: "flour", txnType: "purchase", qtyDelta: 100, unitCostCents: 200n, performedBy: "u", performedAt: "2026-05-19T10:00:00Z" }),
      Transaction.create({ id: "w1", itemId: "flour", txnType: "waste", qtyDelta: -3, reasonCode: "spoilage", performedBy: "u", performedAt: "2026-05-20T10:00:00Z" }),
      Transaction.create({ id: "w2", itemId: "flour", txnType: "waste", qtyDelta: -2, reasonCode: "spoilage", performedBy: "u", performedAt: "2026-05-20T11:00:00Z" }),
      Transaction.create({ id: "w3", itemId: "flour", txnType: "waste", qtyDelta: -1, reasonCode: "drop", performedBy: "u", performedAt: "2026-05-20T12:00:00Z" }),
    ]);
    const r = await new WasteReport(items, ledger).run("2026-05-20T00:00:00Z", "2026-05-20T23:59:59Z");
    expect(r.rows).toEqual([
      { itemId: "flour", reasonCode: "spoilage", totalQty: 5, valueCents: 1000n },
      { itemId: "flour", reasonCode: "drop", totalQty: 1, valueCents: 200n },
    ]);
  });
});

describe("CogsReport", () => {
  it("computes COGS for each prep_produced batch in range using rollupCost", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "marinara", name: "Marinara", category: "prep", unit: "L", shelfLifeDays: 7 }));
    await items.save(Item.create({ id: "tomato", name: "Tomato", category: "raw", unit: "kg" }));

    const recipes = new InMemoryRecipeRepository();
    await recipes.save(Recipe.create({
      id: "rec1", parentItemId: "marinara", version: 1, isActive: true,
      yieldQty: 5, yieldUnit: "L", createdBy: "owner",
      components: [{ childItemId: "tomato", qty: 2, unit: "kg", sortOrder: 0 }],
    }));

    const ledger = new InMemoryTransactionLedger();
    await ledger.append([
      Transaction.create({ id: "p1", itemId: "tomato", txnType: "purchase", qtyDelta: 100, unitCostCents: 200n, performedBy: "u", performedAt: "2026-05-19T10:00:00Z" }),
      Transaction.create({ id: "pp1", itemId: "marinara", batchId: "b1", txnType: "prep_produced", qtyDelta: 10, performedBy: "u", performedAt: "2026-05-20T10:00:00Z" }),
    ]);

    const r = await new CogsReport(items, recipes, ledger).run("2026-05-20T00:00:00Z", "2026-05-20T23:59:59Z");
    expect(r.rows).toEqual([
      { itemId: "marinara", batchId: "b1", batchSize: 10, perUnitCostCents: 80n, totalCostCents: 800n },
    ]);
  });
});

describe("VarianceReport", () => {
  it("lists recount_adjust txns in range with value at last purchase cost", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g" }));
    const ledger = new InMemoryTransactionLedger();
    await ledger.append([
      Transaction.create({ id: "p1", itemId: "flour", txnType: "purchase", qtyDelta: 10, unitCostCents: 200n, performedBy: "u", performedAt: "2026-05-19T10:00:00Z" }),
      Transaction.create({ id: "a1", itemId: "flour", txnType: "recount_adjust", qtyDelta: -1, performedBy: "u", performedAt: "2026-05-20T10:00:00Z" }),
      Transaction.create({ id: "a2", itemId: "flour", txnType: "recount_adjust", qtyDelta: 2, performedBy: "u", performedAt: "2026-05-20T11:00:00Z" }),
    ]);
    const r = await new VarianceReport(items, ledger).run("2026-05-20T00:00:00Z", "2026-05-20T23:59:59Z");
    expect(r.rows).toEqual([
      { itemId: "flour", delta: -1, valueCents: -200n },
      { itemId: "flour", delta: 2, valueCents: 400n },
    ]);
  });
});
