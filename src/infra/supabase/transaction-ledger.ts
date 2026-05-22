import type { TransactionLedger } from "@/ports/transaction-ledger";
import { Transaction, type TxnType } from "@/domain/transaction/transaction";
import { serviceRoleClient } from "./client";

// Domain stores money as bigint cents; DB stores unit_cost as numeric dollars
// (per the M0 convention). Convert at the adapter boundary.
const centsToDollars = (c: bigint | null): number | null =>
  c == null ? null : Number(c) / 100;

const dollarsToCents = (d: string | number | null): bigint | null =>
  d == null ? null : BigInt(Math.round(Number(d) * 100));

type TxnRow = {
  id: string;
  item_id: string;
  batch_id: string | null;
  txn_type: string;
  qty_delta: string | number;
  unit_cost: string | number | null;
  supplier_id: string | null;
  reference_txn_id: string | null;
  reason_code: string | null;
  notes: string | null;
  performed_by: string;
  performed_at: string;
};

const rowToTxn = (r: TxnRow): Transaction =>
  Transaction.create({
    id: r.id,
    itemId: r.item_id,
    batchId: r.batch_id,
    txnType: r.txn_type as TxnType,
    qtyDelta: Number(r.qty_delta),
    unitCostCents: dollarsToCents(r.unit_cost),
    supplierId: r.supplier_id,
    referenceTxnId: r.reference_txn_id,
    reasonCode: r.reason_code,
    notes: r.notes,
    performedBy: r.performed_by,
    performedAt: r.performed_at,
  });

export class SupabaseTransactionLedger implements TransactionLedger {
  private c = serviceRoleClient();

  async append(txns: Transaction[]): Promise<void> {
    if (txns.length === 0) return;
    const rows = txns.map((t) => ({
      id: t.id,
      item_id: t.itemId,
      batch_id: t.batchId,
      txn_type: t.txnType,
      qty_delta: t.qtyDelta,
      unit_cost: centsToDollars(t.unitCostCents),
      supplier_id: t.supplierId,
      reference_txn_id: t.referenceTxnId,
      reason_code: t.reasonCode,
      notes: t.notes,
      performed_by: t.performedBy,
      performed_at: t.performedAt,
    }));
    // Single INSERT statement so the matview-refresh trigger fires once for
    // the whole batch instead of per-row.
    const { error } = await this.c.from("stock_transactions").insert(rows);
    if (error) throw error;
  }

  async forItem(itemId: string, since?: string): Promise<Transaction[]> {
    let q = this.c
      .from("stock_transactions")
      .select("*")
      .eq("item_id", itemId)
      .order("performed_at", { ascending: true });
    if (since) q = q.gte("performed_at", since);
    const { data, error } = await q;
    if (error) throw error;
    return (data as TxnRow[]).map(rowToTxn);
  }

  async unitCostCentsFor(itemId: string): Promise<bigint | null> {
    const { data, error } = await this.c
      .from("stock_transactions")
      .select("unit_cost")
      .eq("item_id", itemId)
      .eq("txn_type", "purchase")
      .not("unit_cost", "is", null)
      .order("performed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return dollarsToCents(data?.unit_cost ?? null);
  }
}
