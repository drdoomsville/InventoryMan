import { RecountRepository } from "@/ports/recount-repository";
import { Recount } from "@/domain/recount/recount";

export class InMemoryRecountRepository implements RecountRepository {
  private recounts = new Map<string, Recount>();
  async findById(id: string) { return this.recounts.get(id) ?? null; }
  async save(r: Recount) { this.recounts.set(r.id, r); }
}
