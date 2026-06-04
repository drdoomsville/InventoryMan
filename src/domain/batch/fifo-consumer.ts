import { Batch } from "./batch";
export interface ConsumeLine { batchId: string; qty: number; }
export interface ConsumeResult { consumed: ConsumeLine[]; updated: Batch[]; }

export function consumeFifo(batches: Batch[], amount: number): ConsumeResult {
  // Reject NaN/0/negative up front. `!(amount > 0)` also catches NaN (which would
  // otherwise slip past `total < amount` and call b.consume(negative), fabricating stock).
  if (!(amount > 0)) throw new Error(`consume amount must be > 0, got ${amount}`);
  // Order by prep date, then expiry, then id — a stable FEFO tie-breaker so two
  // batches prepped the same day consume the sooner-to-expire one first and the
  // result is deterministic regardless of input/query ordering.
  const sorted = [...batches].sort((a, b) =>
    a.prepDate.localeCompare(b.prepDate) ||
    a.expiryDate.localeCompare(b.expiryDate) ||
    a.id.localeCompare(b.id));
  const total = sorted.reduce((s, b) => s + b.qtyRemaining, 0);
  if (total < amount) throw new Error(`Insufficient stock: have ${total}, need ${amount}`);
  let need = amount;
  const consumed: ConsumeLine[] = [];
  const updated: Batch[] = [];
  for (const b of sorted) {
    // `<= 0` not `=== 0`: float subtraction can leave a tiny residual that an
    // exact comparison would miss, pushing a spurious zero-qty consume line.
    if (need <= 0) { updated.push(b); continue; }
    const take = Math.min(need, b.qtyRemaining);
    consumed.push({ batchId: b.id, qty: take });
    updated.push(b.consume(take));
    need -= take;
  }
  return { consumed, updated };
}
