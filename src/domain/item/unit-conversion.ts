export interface ConversionRow {
  itemId: string; from: string; to: string; factor: number;
}

export class UnitConverter {
  private map = new Map<string, number>();
  constructor(rows: ConversionRow[]) {
    for (const r of rows) this.map.set(`${r.itemId}:${r.from}->${r.to}`, r.factor);
  }
  toCanonical(itemId: string, qty: number, from: string, to: string): number {
    if (from === to) return qty;
    const f = this.map.get(`${itemId}:${from}->${to}`);
    if (f == null) throw new Error(`No conversion for ${itemId} ${from}->${to}`);
    return qty * f;
  }
}
