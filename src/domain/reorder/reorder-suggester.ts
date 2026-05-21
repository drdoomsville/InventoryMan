export interface ReorderItem {
  id: string; name: string;
  preferredSupplierId: string | null;
  reorderMin: number | null; reorderMax: number | null;
  onHand: number;
}
export interface ReorderLine { itemId: string; qty: number; }
export interface ReorderSuggestion { supplierId: string | null; lines: ReorderLine[]; }

export function suggestReorder(items: ReorderItem[]): ReorderSuggestion[] {
  const grouped = new Map<string | null, ReorderLine[]>();
  for (const i of items) {
    if (i.reorderMin == null || i.onHand >= i.reorderMin) continue;
    const target = i.reorderMax ?? i.reorderMin;
    const qty = target - i.onHand;
    const key = i.preferredSupplierId;
    const arr = grouped.get(key) ?? [];
    arr.push({ itemId: i.id, qty });
    grouped.set(key, arr);
  }
  return [...grouped.entries()].map(([supplierId, lines]) => ({ supplierId, lines }));
}
