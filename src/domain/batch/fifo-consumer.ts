import { Batch } from "./batch";
export interface ConsumeLine { batchId: string; qty: number; }
export interface ConsumeResult { consumed: ConsumeLine[]; updated: Batch[]; }

export function consumeFifo(batches: Batch[], amount: number): ConsumeResult {
  const sorted = [...batches].sort((a, b) => a.prepDate.localeCompare(b.prepDate));
  const total = sorted.reduce((s, b) => s + b.qtyRemaining, 0);
  if (total < amount) throw new Error(`Insufficient stock: have ${total}, need ${amount}`);
  let need = amount;
  const consumed: ConsumeLine[] = [];
  const updated: Batch[] = [];
  for (const b of sorted) {
    if (need === 0) { updated.push(b); continue; }
    const take = Math.min(need, b.qtyRemaining);
    consumed.push({ batchId: b.id, qty: take });
    updated.push(b.consume(take));
    need -= take;
  }
  return { consumed, updated };
}
