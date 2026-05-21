import type { Transaction } from "@/domain/transaction/transaction";
export interface TransactionLedger {
  append(txns: Transaction[]): Promise<void>;
  forItem(itemId: string, since?: string): Promise<Transaction[]>;
  unitCostCentsFor(itemId: string): Promise<bigint | null>;
}
