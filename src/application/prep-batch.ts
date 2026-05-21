import { ItemRepository } from "@/ports/item-repository";
import { RecipeRepository } from "@/ports/recipe-repository";
import { BatchRepository } from "@/ports/batch-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Batch } from "@/domain/batch/batch";
import { Transaction } from "@/domain/transaction/transaction";
import { consumeFifo } from "@/domain/batch/fifo-consumer";
import { Result, ok, err } from "@/lib/result";

export interface PrepBatchInput {
  itemId: string;
  batchSize: number;
  preppedBy: string;
  notes?: string;
}

export class PrepBatch {
  constructor(
    private items: ItemRepository,
    private recipes: RecipeRepository,
    private batches: BatchRepository,
    private ledger: TransactionLedger,
    private clock: Clock,
    private ids: IdGenerator,
  ) {}

  async execute(input: PrepBatchInput): Promise<Result<{ batchId: string }, string>> {
    const parent = await this.items.findById(input.itemId);
    if (!parent) return err(`Unknown item: ${input.itemId}`);
    if (parent.category !== "prep" && parent.category !== "finished") return err("Item is not preppable");
    if (parent.shelfLifeDays == null) return err("Missing shelf life on prep item");

    const recipe = await this.recipes.findActiveByItem(input.itemId);
    if (!recipe) return err(`No active recipe for ${input.itemId}`);

    const scale = input.batchSize / recipe.yieldQty;
    const at = this.clock.now();
    const today = at.toISOString().slice(0, 10);
    const expiry = new Date(at.getTime() + parent.shelfLifeDays * 24 * 3600 * 1000)
      .toISOString().slice(0, 10);

    const newBatch = Batch.create({
      id: this.ids.uuid(),
      itemId: input.itemId,
      prepDate: today,
      expiryDate: expiry,
      qtyInitial: input.batchSize,
      preppedBy: input.preppedBy,
      recipeIdUsed: recipe.id,
      notes: input.notes ?? null,
    });

    const produced = Transaction.create({
      id: this.ids.uuid(),
      itemId: input.itemId,
      batchId: newBatch.id,
      txnType: "prep_produced",
      qtyDelta: input.batchSize,
      performedBy: input.preppedBy,
      performedAt: at.toISOString(),
    });

    const consumedTxns: Transaction[] = [];
    for (const comp of recipe.components) {
      const needed = comp.qty * scale;
      const child = await this.items.findById(comp.childItemId);
      if (!child) return err(`Recipe references unknown item: ${comp.childItemId}`);
      if (child.category === "prep" || child.category === "finished") {
        const avail = await this.batches.findAvailableByItem(comp.childItemId);
        const { consumed, updated } = consumeFifo(avail, needed);
        for (const c of consumed) {
          consumedTxns.push(Transaction.create({
            id: this.ids.uuid(),
            itemId: comp.childItemId,
            batchId: c.batchId,
            txnType: "prep_consumed",
            qtyDelta: -c.qty,
            referenceTxnId: produced.id,
            performedBy: input.preppedBy,
            performedAt: at.toISOString(),
          }));
        }
        for (const b of updated) await this.batches.update(b);
      } else {
        consumedTxns.push(Transaction.create({
          id: this.ids.uuid(),
          itemId: comp.childItemId,
          txnType: "prep_consumed",
          qtyDelta: -needed,
          referenceTxnId: produced.id,
          performedBy: input.preppedBy,
          performedAt: at.toISOString(),
        }));
      }
    }

    await this.batches.save(newBatch);
    await this.ledger.append([produced, ...consumedTxns]);
    return ok({ batchId: newBatch.id });
  }
}
