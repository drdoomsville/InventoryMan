export interface RecountLineInput { itemId: string; systemQty: number; countedQty: number; }
export interface VarianceAdjustment { itemId: string; delta: number; }

export function computeVariances(lines: RecountLineInput[]): VarianceAdjustment[] {
  const out: VarianceAdjustment[] = [];
  for (const l of lines) {
    const delta = l.countedQty - l.systemQty;
    if (delta !== 0) out.push({ itemId: l.itemId, delta });
  }
  return out;
}
