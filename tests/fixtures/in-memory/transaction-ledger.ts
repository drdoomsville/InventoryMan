import { TransactionLedger } from "@/ports/transaction-ledger";
import { Transaction } from "@/domain/transaction/transaction";
export class InMemoryTransactionLedger implements TransactionLedger {
  public txns: Transaction[] = [];
  async append(t: Transaction[]) { this.txns.push(...t); }
  async forItem(id: string, since?: string) {
    return this.txns.filter(t => t.itemId === id && (!since || t.performedAt >= since));
  }
  async unitCostCentsFor(id: string) {
    const purchases = this.txns.filter(t => t.itemId === id && t.txnType === "purchase" && t.unitCostCents != null);
    if (purchases.length === 0) return null;
    return purchases[purchases.length - 1].unitCostCents!;
  }
}
