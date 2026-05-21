import { ItemRepository } from "@/ports/item-repository";
import { RecountRepository } from "@/ports/recount-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Transaction } from "@/domain/transaction/transaction";
import { computeVariances } from "@/domain/recount/variance-calculator";
import { Result, ok, err } from "@/lib/result";

export interface CompleteRecountInput {
  recountId: string;
  signedOffBy: string;
  lines: { itemId: string; countedQty: number }[];
}

export class CompleteRecount {
  constructor(
    private items: ItemRepository,
    private recounts: RecountRepository,
    private ledger: TransactionLedger,
    private clock: Clock,
    private ids: IdGenerator,
  ) {}

  async execute(input: CompleteRecountInput): Promise<Result<void, string>> {
    const r = await this.recounts.findById(input.recountId);
    if (!r) return err(`Recount not found: ${input.recountId}`);
    if (r.completedAt) return err("Recount already completed");

    const enriched = await Promise.all(input.lines.map(async l => {
      const onHand = await this.items.onHand(l.itemId);
      return { itemId: l.itemId, systemQty: onHand, countedQty: l.countedQty };
    }));

    const adjustments = computeVariances(enriched);
    const at = this.clock.now().toISOString();
    const txns = adjustments.map(a => Transaction.create({
      id: this.ids.uuid(),
      itemId: a.itemId,
      txnType: "recount_adjust",
      qtyDelta: a.delta,
      performedBy: input.signedOffBy,
      performedAt: at,
      notes: `Recount ${input.recountId}`,
    }));
    await this.ledger.append(txns);

    const completed = r.complete(at, input.signedOffBy);
    await this.recounts.save(completed);
    return ok(undefined);
  }
}
