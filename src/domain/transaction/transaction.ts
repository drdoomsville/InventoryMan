export type TxnType = "purchase" | "prep_produced" | "prep_consumed" | "waste" | "sale" | "recount_adjust" | "transfer";

export interface TxnProps {
  id: string; itemId: string; batchId?: string | null; txnType: TxnType; qtyDelta: number;
  unitCostCents?: bigint | null; supplierId?: string | null; referenceTxnId?: string | null;
  reasonCode?: string | null; notes?: string | null; performedBy: string; performedAt: string;
}

export class Transaction {
  private constructor(private readonly p: Required<TxnProps>) {}
  static create(p: TxnProps): Transaction {
    if (p.qtyDelta === 0) throw new Error("qtyDelta must be non-zero");
    const positive: TxnType[] = ["purchase", "prep_produced"];
    const negative: TxnType[] = ["prep_consumed", "waste", "sale"];
    if (positive.includes(p.txnType) && p.qtyDelta <= 0) throw new Error(`${p.txnType} requires positive qtyDelta`);
    if (negative.includes(p.txnType) && p.qtyDelta >= 0) throw new Error(`${p.txnType} requires negative qtyDelta`);
    return new Transaction({
      id: p.id, itemId: p.itemId, batchId: p.batchId ?? null, txnType: p.txnType, qtyDelta: p.qtyDelta,
      unitCostCents: p.unitCostCents ?? null, supplierId: p.supplierId ?? null,
      referenceTxnId: p.referenceTxnId ?? null, reasonCode: p.reasonCode ?? null,
      notes: p.notes ?? null, performedBy: p.performedBy, performedAt: p.performedAt,
    });
  }
  get id() { return this.p.id; } get itemId() { return this.p.itemId; }
  get txnType() { return this.p.txnType; } get qtyDelta() { return this.p.qtyDelta; }
  get batchId() { return this.p.batchId; } get unitCostCents() { return this.p.unitCostCents; }
  get supplierId() { return this.p.supplierId; } get referenceTxnId() { return this.p.referenceTxnId; }
  get reasonCode() { return this.p.reasonCode; }
  get notes() { return this.p.notes; }
  get performedBy() { return this.p.performedBy; }
  get performedAt() { return this.p.performedAt; }
}
