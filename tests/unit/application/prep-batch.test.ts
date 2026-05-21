import { describe, it, expect } from "vitest";
import { PrepBatch } from "@/application/prep-batch";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryRecipeRepository } from "../../fixtures/in-memory/recipe-repository";
import { InMemoryBatchRepository } from "../../fixtures/in-memory/batch-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { FixedClock } from "../../fixtures/in-memory/clock";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";
import { Item } from "@/domain/item/item";
import { Recipe } from "@/domain/recipe/recipe";

describe("PrepBatch", () => {
  it("creates a batch and emits prep_produced + prep_consumed txns", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "marinara", name: "Marinara", category: "prep", unit: "L", shelfLifeDays: 7 }));
    await items.save(Item.create({ id: "tomato", name: "Tomato", category: "raw", unit: "kg" }));
    items.setStock("tomato", 10);

    const recipes = new InMemoryRecipeRepository();
    await recipes.save(Recipe.create({
      id: "rec1", parentItemId: "marinara", version: 1, isActive: true,
      yieldQty: 5, yieldUnit: "L", createdBy: "owner",
      components: [{ childItemId: "tomato", qty: 2, unit: "kg", sortOrder: 0 }],
    }));

    const batches = new InMemoryBatchRepository();
    const ledger = new InMemoryTransactionLedger();
    const uc = new PrepBatch(items, recipes, batches, ledger, new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());

    const r = await uc.execute({ itemId: "marinara", batchSize: 10, preppedBy: "lead1" });

    expect(r._tag).toBe("ok");
    expect(ledger.txns.find(t => t.txnType === "prep_produced")?.qtyDelta).toBe(10);
    expect(ledger.txns.find(t => t.txnType === "prep_consumed" && t.itemId === "tomato")?.qtyDelta).toBe(-4);
    const stored = await batches.findAvailableByItem("marinara");
    expect(stored).toHaveLength(1);
    expect(stored[0].qtyInitial).toBe(10);
  });

  it("fails if no active recipe", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "marinara", name: "Marinara", category: "prep", unit: "L", shelfLifeDays: 7 }));
    const uc = new PrepBatch(
      items,
      new InMemoryRecipeRepository(),
      new InMemoryBatchRepository(),
      new InMemoryTransactionLedger(),
      new FixedClock("2026-05-20T10:00:00Z"),
      new SeqIdGenerator(),
    );
    const r = await uc.execute({ itemId: "marinara", batchSize: 5, preppedBy: "lead1" });
    expect(r._tag).toBe("err");
  });

  it("rejects non-preppable item", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g" }));
    const uc = new PrepBatch(
      items,
      new InMemoryRecipeRepository(),
      new InMemoryBatchRepository(),
      new InMemoryTransactionLedger(),
      new FixedClock("2026-05-20T10:00:00Z"),
      new SeqIdGenerator(),
    );
    const r = await uc.execute({ itemId: "flour", batchSize: 5, preppedBy: "lead1" });
    expect(r._tag).toBe("err");
  });
});
