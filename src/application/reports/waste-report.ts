import { ItemRepository } from "@/ports/item-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";

export interface WasteRow {
  itemId: string;
  reasonCode: string;
  totalQty: number;
  valueCents: bigint;
}

export class WasteReport {
  constructor(
    private items: ItemRepository,
    private ledger: TransactionLedger,
  ) {}

  async run(rangeStart: string, rangeEnd: string): Promise<{ rows: WasteRow[] }> {
    const all = await this.items.findAll();
    const rows: WasteRow[] = [];
    for (const item of all) {
      const txns = await this.ledger.forItem(item.id, rangeStart);
      const inRange = txns.filter(t => t.txnType === "waste" && t.performedAt <= rangeEnd);
      if (inRange.length === 0) continue;
      const unitCost = (await this.ledger.unitCostCentsFor(item.id)) ?? 0n;
      const grouped = new Map<string, number>();
      const order: string[] = [];
      for (const t of inRange) {
        const reason = t.reasonCode ?? "unknown";
        if (!grouped.has(reason)) order.push(reason);
        grouped.set(reason, (grouped.get(reason) ?? 0) + -t.qtyDelta);
      }
      for (const reason of order) {
        const totalQty = grouped.get(reason)!;
        rows.push({
          itemId: item.id,
          reasonCode: reason,
          totalQty,
          valueCents: BigInt(Math.round(totalQty * 100)) * unitCost / 100n,
        });
      }
    }
    return { rows };
  }
}
