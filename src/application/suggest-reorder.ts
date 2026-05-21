import { ItemRepository } from "@/ports/item-repository";
import { suggestReorder, ReorderSuggestion } from "@/domain/reorder/reorder-suggester";
import { Result, ok } from "@/lib/result";

export class SuggestReorder {
  constructor(private items: ItemRepository) {}

  async execute(): Promise<Result<ReorderSuggestion[], never>> {
    const all = await this.items.findAll();
    const enriched = await Promise.all(all.map(async i => ({
      id: i.id,
      name: i.name,
      preferredSupplierId: i.preferredSupplierId,
      reorderMin: i.reorderMin,
      reorderMax: i.reorderMax,
      onHand: await this.items.onHand(i.id),
    })));
    return ok(suggestReorder(enriched));
  }
}
