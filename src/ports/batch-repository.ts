import type { Batch } from "@/domain/batch/batch";
export interface BatchRepository {
  findAvailableByItem(itemId: string): Promise<Batch[]>;
  save(batch: Batch): Promise<void>;
  update(batch: Batch): Promise<void>;
  expiringWithin(days: number): Promise<Batch[]>;
}
