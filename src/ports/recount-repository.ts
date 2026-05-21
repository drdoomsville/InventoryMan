import type { Recount } from "@/domain/recount/recount";

export interface RecountRepository {
  findById(id: string): Promise<Recount | null>;
  save(r: Recount): Promise<void>;
}
