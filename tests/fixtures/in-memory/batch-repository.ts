import { BatchRepository } from "@/ports/batch-repository";
import { Batch } from "@/domain/batch/batch";
export class InMemoryBatchRepository implements BatchRepository {
  private batches = new Map<string, Batch>();
  async findAvailableByItem(itemId: string) {
    return [...this.batches.values()].filter(b => b.itemId === itemId && b.qtyRemaining > 0);
  }
  async save(b: Batch) { this.batches.set(b.id, b); }
  async update(b: Batch) { this.batches.set(b.id, b); }
  async expiringWithin(days: number) {
    const now = Date.now();
    const cutoff = now + days * 24 * 60 * 60 * 1000;
    // Match the Supabase adapter contract: only batches with stock remaining.
    return [...this.batches.values()].filter(
      b => b.qtyRemaining > 0 && new Date(b.expiryDate).getTime() <= cutoff,
    );
  }
}
