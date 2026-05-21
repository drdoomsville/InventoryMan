import type { Item } from "@/domain/item/item";
export interface ItemRepository {
  findById(id: string): Promise<Item | null>;
  findAll(opts?: { includeArchived?: boolean }): Promise<Item[]>;
  save(item: Item): Promise<void>;
  onHand(itemId: string): Promise<number>;
}
