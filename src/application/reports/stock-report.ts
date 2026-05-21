import { ItemRepository } from "@/ports/item-repository";

export interface StockRow {
  itemId: string;
  name: string;
  onHand: number;
  reorderMin: number | null;
  belowReorderMin: boolean;
}

export class StockReport {
  constructor(private items: ItemRepository) {}

  async run(): Promise<{ rows: StockRow[] }> {
    const all = await this.items.findAll();
    const rows = await Promise.all(all.map(async i => {
      const onHand = await this.items.onHand(i.id);
      return {
        itemId: i.id,
        name: i.name,
        onHand,
        reorderMin: i.reorderMin,
        belowReorderMin: i.reorderMin != null && onHand < i.reorderMin,
      };
    }));
    return { rows };
  }
}
