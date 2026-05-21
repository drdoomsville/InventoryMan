import { ItemCategory } from "./category";

export interface ItemProps {
  id: string;
  name: string;
  category: ItemCategory;
  unit: string;
  preferredSupplierId?: string | null;
  reorderMin?: number | null;
  reorderMax?: number | null;
  shelfLifeDays?: number | null;
  archived?: boolean;
}

export class Item {
  private constructor(private readonly props: Required<ItemProps>) {}

  static create(p: ItemProps): Item {
    if (!p.name.trim()) throw new Error("Item.name must not be empty");
    if ((p.category === "prep" || p.category === "finished") && (!p.shelfLifeDays || p.shelfLifeDays <= 0)) {
      throw new Error("prep/finished items require shelfLifeDays > 0");
    }
    if (p.reorderMin != null && p.reorderMax != null && p.reorderMax < p.reorderMin) {
      throw new Error("reorderMax must be >= reorderMin");
    }
    return new Item({
      id: p.id, name: p.name, category: p.category, unit: p.unit,
      preferredSupplierId: p.preferredSupplierId ?? null,
      reorderMin: p.reorderMin ?? null, reorderMax: p.reorderMax ?? null,
      shelfLifeDays: p.shelfLifeDays ?? null, archived: p.archived ?? false,
    });
  }

  get id() { return this.props.id; }
  get name() { return this.props.name; }
  get category() { return this.props.category; }
  get unit() { return this.props.unit; }
  get shelfLifeDays() { return this.props.shelfLifeDays; }
  get reorderMin() { return this.props.reorderMin; }
  get reorderMax() { return this.props.reorderMax; }
  get preferredSupplierId() { return this.props.preferredSupplierId; }
  get archived() { return this.props.archived; }
}
