import { ItemRepository } from "@/ports/item-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Transaction } from "@/domain/transaction/transaction";
import { Result, ok, err } from "@/lib/result";

export interface LogPurchaseInput {
  itemId: string;
  qty: number;
  unitCostCents: bigint;
  supplierId: string | null;
  performedBy: string;
  notes?: string;
}

export class LogPurchase {
  constructor(
    private items: ItemRepository,
    private ledger: TransactionLedger,
    private clock: Clock,
    private ids: IdGenerator,
  ) {}

  async execute(input: LogPurchaseInput): Promise<Result<{ txnId: string }, string>> {
    const item = await this.items.findById(input.itemId);
    if (!item) return err(`Unknown item: ${input.itemId}`);
    const txn = Transaction.create({
      id: this.ids.uuid(),
      itemId: input.itemId,
      txnType: "purchase",
      qtyDelta: input.qty,
      unitCostCents: input.unitCostCents,
      supplierId: input.supplierId,
      notes: input.notes ?? null,
      performedBy: input.performedBy,
      performedAt: this.clock.now().toISOString(),
    });
    await this.ledger.append([txn]);
    return ok({ txnId: txn.id });
  }
}
