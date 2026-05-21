import { ItemRepository } from "@/ports/item-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";

export interface VarianceRow {
  itemId: string;
  delta: number;
  valueCents: bigint;
}

export class VarianceReport {
  constructor(
    private items: ItemRepository,
    private ledger: TransactionLedger,
  ) {}

  async run(rangeStart: string, rangeEnd: string): Promise<{ rows: VarianceRow[] }> {
    const all = await this.items.findAll();
    const rows: VarianceRow[] = [];
    for (const item of all) {
      const txns = await this.ledger.forItem(item.id, rangeStart);
      const inRange = txns.filter(t => t.txnType === "recount_adjust" && t.performedAt <= rangeEnd);
      if (inRange.length === 0) continue;
      const unitCost = (await this.ledger.unitCostCentsFor(item.id)) ?? 0n;
      for (const t of inRange) {
        rows.push({
          itemId: item.id,
          delta: t.qtyDelta,
          valueCents: BigInt(Math.round(t.qtyDelta * 100)) * unitCost / 100n,
        });
      }
    }
    return { rows };
  }
}
