export interface RecipeForCost {
  yieldQty: number; yieldUnit: string;
  components: { childItemId: string; qty: number; unit: string }[];
}
export interface CostResult { perYieldUnitCents: bigint; totalCents: bigint; }

// Round-half-away-from-zero integer division. Plain bigint `/` floors toward
// zero, which silently undercounts every component contribution and per-unit
// cost (compounding through nested recipes). Cost-of-goods must round, not truncate.
const roundDiv = (a: bigint, b: bigint): bigint => {
  const half = b / 2n;
  return a >= 0n ? (a + half) / b : (a - half) / b;
};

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
    total += roundDiv(sub.perYieldUnitCents * BigInt(Math.round(c.qty * 100)), 100n);
  }
  visiting.delete(itemId);
  // Scale yield by 100 instead of Math.round()-ing it to an integer, so a
  // fractional yield (e.g. 0.5 L) divides correctly rather than collapsing to 1.
  const yieldScaled = BigInt(Math.round(r.yieldQty * 100));
  if (yieldScaled <= 0n) throw new Error(`Invalid yieldQty for ${itemId}`);
  const perUnit = roundDiv(total * 100n, yieldScaled);
  return { perYieldUnitCents: perUnit, totalCents: total };
}
