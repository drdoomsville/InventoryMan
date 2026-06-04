import type { BatchRepository } from "@/ports/batch-repository";
import { Batch } from "@/domain/batch/batch";
import { serviceRoleClient } from "./client";

type BatchRow = {
  id: string;
  item_id: string;
  prep_date: string;
  expiry_date: string;
  qty_initial: string | number;
  qty_remaining: string | number;
  prepped_by: string;
  recipe_id_used: string | null;
  notes: string | null;
};

const rowToBatch = (r: BatchRow): Batch =>
  Batch.create({
    id: r.id,
    itemId: r.item_id,
    prepDate: r.prep_date,
    expiryDate: r.expiry_date,
    qtyInitial: Number(r.qty_initial),
    qtyRemaining: Number(r.qty_remaining),
    preppedBy: r.prepped_by,
    recipeIdUsed: r.recipe_id_used,
    notes: r.notes,
  });

export class SupabaseBatchRepository implements BatchRepository {
  private c = serviceRoleClient();

  async findAvailableByItem(itemId: string): Promise<Batch[]> {
    const { data, error } = await this.c
      .from("batches")
      .select("*")
      .eq("item_id", itemId)
      .gt("qty_remaining", 0)
      .order("prep_date", { ascending: true })
      .order("expiry_date", { ascending: true })
      .order("id", { ascending: true });
    if (error) throw error;
    return (data as BatchRow[]).map(rowToBatch);
  }

  async save(batch: Batch): Promise<void> {
    const { error } = await this.c.from("batches").insert({
      id: batch.id,
      item_id: batch.itemId,
      prep_date: batch.prepDate,
      expiry_date: batch.expiryDate,
      qty_initial: batch.qtyInitial,
      qty_remaining: batch.qtyRemaining,
      prepped_by: batch.preppedBy,
      recipe_id_used: batch.recipeIdUsed,
      notes: batch.notes,
    });
    if (error) throw error;
  }

  async update(batch: Batch): Promise<void> {
    const { error } = await this.c.rpc("update_batch_qty", {
      p_id: batch.id,
      p_new_remaining: batch.qtyRemaining,
    });
    if (error) throw error;
  }

  async expiringWithin(days: number): Promise<Batch[]> {
    const cutoff = new Date();
    cutoff.setUTCDate(cutoff.getUTCDate() + days);
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    const { data, error } = await this.c
      .from("batches")
      .select("*")
      .gt("qty_remaining", 0)
      .lte("expiry_date", cutoffIso)
      .order("expiry_date", { ascending: true });
    if (error) throw error;
    return (data as BatchRow[]).map(rowToBatch);
  }
}
