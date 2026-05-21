export interface RecipeForCost {
  yieldQty: number; yieldUnit: string;
  components: { childItemId: string; qty: number; unit: string }[];
}
export interface CostResult { perYieldUnitCents: bigint; totalCents: bigint; }

export function rollupCost(
  itemId: string,
  recipes: Map<string, RecipeForCost>,
  rawCostPerUnitCents: Map<string, bigint>,
  visiting = new Set<string>()
): CostResult {
  const cached = rawCostPerUnitCents.get(itemId);
  if (cached != null) return { perYieldUnitCents: cached, totalCents: cached };
  if (visiting.has(itemId)) throw new Error(`Cycle in cost rollup at ${itemId}`);
  visiting.add(itemId);
  const r = recipes.get(itemId);
  if (!r) throw new Error(`No recipe and no raw cost for ${itemId}`);
  let total = 0n;
  for (const c of r.components) {
    const sub = rollupCost(c.childItemId, recipes, rawCostPerUnitCents, visiting);
    total += sub.perYieldUnitCents * BigInt(Math.round(c.qty * 100)) / 100n;
  }
  visiting.delete(itemId);
  const perUnit = total / BigInt(Math.max(1, Math.round(r.yieldQty)));
  return { perYieldUnitCents: perUnit, totalCents: total };
}
