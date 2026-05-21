import { ItemRepository } from "@/ports/item-repository";
import { Item } from "@/domain/item/item";
export class InMemoryItemRepository implements ItemRepository {
  private items = new Map<string, Item>();
  private stock = new Map<string, number>();
  async findById(id: string) { return this.items.get(id) ?? null; }
  async findAll(opts?: { includeArchived?: boolean }) {
    return [...this.items.values()].filter(i => opts?.includeArchived || !i.archived);
  }
  async save(i: Item) { this.items.set(i.id, i); }
  async onHand(id: string) { return this.stock.get(id) ?? 0; }
  setStock(id: string, n: number) { this.stock.set(id, n); }
}
