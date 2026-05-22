import type { ItemRepository } from "@/ports/item-repository";
import { Item } from "@/domain/item/item";
import type { ItemCategory } from "@/domain/item/category";
import { serviceRoleClient } from "./client";

export class SupabaseItemRepository implements ItemRepository {
  private c = serviceRoleClient();

  async findById(id: string): Promise<Item | null> {
    const { data, error } = await this.c.from("items").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return Item.create({
      id: data.id,
      name: data.name,
      category: data.category as ItemCategory,
      unit: data.unit,
      preferredSupplierId: data.preferred_supplier_id,
      reorderMin: data.reorder_min == null ? null : Number(data.reorder_min),
      reorderMax: data.reorder_max == null ? null : Number(data.reorder_max),
      shelfLifeDays: data.shelf_life_days,
      archived: data.archived,
    });
  }

  async findAll(opts?: { includeArchived?: boolean }): Promise<Item[]> {
    let q = this.c.from("items").select("*");
    if (!opts?.includeArchived) q = q.eq("archived", false);
    const { data, error } = await q;
    if (error) throw error;
    return data.map((d) =>
      Item.create({
        id: d.id,
        name: d.name,
        category: d.category as ItemCategory,
        unit: d.unit,
        preferredSupplierId: d.preferred_supplier_id,
        reorderMin: d.reorder_min == null ? null : Number(d.reorder_min),
        reorderMax: d.reorder_max == null ? null : Number(d.reorder_max),
        shelfLifeDays: d.shelf_life_days,
        archived: d.archived,
      })
    );
  }

  async save(i: Item): Promise<void> {
    const { error } = await this.c.from("items").upsert({
      id: i.id,
      name: i.name,
      category: i.category,
      unit: i.unit,
      preferred_supplier_id: i.preferredSupplierId,
      reorder_min: i.reorderMin,
      reorder_max: i.reorderMax,
      shelf_life_days: i.shelfLifeDays,
      archived: i.archived,
    });
    if (error) throw error;
  }

  async onHand(itemId: string): Promise<number> {
    const { data, error } = await this.c
      .from("item_stock")
      .select("on_hand")
      .eq("item_id", itemId)
      .maybeSingle();
    if (error) throw error;
    return Number(data?.on_hand ?? 0);
  }
}
