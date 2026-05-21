import { ItemRepository } from "@/ports/item-repository";
import { BatchRepository } from "@/ports/batch-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Transaction } from "@/domain/transaction/transaction";
import { consumeFifo } from "@/domain/batch/fifo-consumer";
import { Result, ok, err } from "@/lib/result";

export interface LogWasteInput {
  itemId: string;
  qty: number;
  reasonCode: string;
  performedBy: string;
  notes?: string;
}

export class LogWaste {
  constructor(
    private items: ItemRepository,
    private batches: BatchRepository,
    private ledger: TransactionLedger,
    private clock: Clock,
    private ids: IdGenerator,
  ) {}

  async execute(input: LogWasteInput): Promise<Result<void, string>> {
    const item = await this.items.findById(input.itemId);
    if (!item) return err(`Unknown item: ${input.itemId}`);
    const at = this.clock.now().toISOString();

    if (item.category === "prep" || item.category === "finished") {
      const available = await this.batches.findAvailableByItem(input.itemId);
      const { consumed, updated } = consumeFifo(available, input.qty);
      const txns = consumed.map(c => Transaction.create({
        id: this.ids.uuid(),
        itemId: input.itemId,
        batchId: c.batchId,
        txnType: "waste",
        qtyDelta: -c.qty,
        reasonCode: input.reasonCode,
        notes: input.notes ?? null,
        performedBy: input.performedBy,
        performedAt: at,
      }));
      await this.ledger.append(txns);
      for (const b of updated) await this.batches.update(b);
    } else {
      const txn = Transaction.create({
        id: this.ids.uuid(),
        itemId: input.itemId,
        txnType: "waste",
        qtyDelta: -input.qty,
        reasonCode: input.reasonCode,
        notes: input.notes ?? null,
        performedBy: input.performedBy,
        performedAt: at,
      });
      await this.ledger.append([txn]);
    }
    return ok(undefined);
  }
}
