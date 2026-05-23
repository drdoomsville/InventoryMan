import type { RecountRepository } from "@/ports/recount-repository";
import { Recount } from "@/domain/recount/recount";
import { serviceRoleClient } from "./client";

type RecountRow = {
  id: string;
  started_at: string;
  completed_at: string | null;
  performed_by: string;
  signed_off_by: string | null;
  notes: string | null;
};

const rowToRecount = (r: RecountRow): Recount =>
  Recount.restore({
    id: r.id,
    startedAt: r.started_at,
    completedAt: r.completed_at,
    performedBy: r.performed_by,
    signedOffBy: r.signed_off_by,
    notes: r.notes,
  });

export class SupabaseRecountRepository implements RecountRepository {
  private c = serviceRoleClient();

  async findById(id: string): Promise<Recount | null> {
    const { data, error } = await this.c
      .from("recounts")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return rowToRecount(data as RecountRow);
  }

  async save(r: Recount): Promise<void> {
    const { error } = await this.c.from("recounts").upsert({
      id: r.id,
      started_at: r.startedAt,
      completed_at: r.completedAt,
      performed_by: r.performedBy,
      signed_off_by: r.signedOffBy,
      notes: r.notes,
    });
    if (error) throw error;
  }
}
