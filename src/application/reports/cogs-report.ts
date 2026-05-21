import { ItemRepository } from "@/ports/item-repository";
import { RecipeRepository } from "@/ports/recipe-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";
import { rollupCost, RecipeForCost } from "@/domain/recipe/cost-rollup";

export interface CogsRow {
  itemId: string;
  batchId: string;
  batchSize: number;
  perUnitCostCents: bigint;
  totalCostCents: bigint;
}

export class CogsReport {
  constructor(
    private items: ItemRepository,
    private recipes: RecipeRepository,
    private ledger: TransactionLedger,
  ) {}

  async run(rangeStart: string, rangeEnd: string): Promise<{ rows: CogsRow[] }> {
    const all = await this.items.findAll();
    const recipeMap = new Map<string, RecipeForCost>();
    const rawCostMap = new Map<string, bigint>();
    for (const item of all) {
      const recipe = await this.recipes.findActiveByItem(item.id);
      if (recipe) {
        recipeMap.set(item.id, {
          yieldQty: recipe.yieldQty,
          yieldUnit: recipe.yieldUnit,
          components: recipe.components.map(c => ({ childItemId: c.childItemId, qty: c.qty, unit: c.unit })),
        });
      } else {
        const cost = await this.ledger.unitCostCentsFor(item.id);
        if (cost != null) rawCostMap.set(item.id, cost);
      }
    }

    const rows: CogsRow[] = [];
    for (const item of all) {
      if (item.category !== "prep" && item.category !== "finished") continue;
      const txns = await this.ledger.forItem(item.id, rangeStart);
      for (const t of txns) {
        if (t.txnType !== "prep_produced") continue;
        if (t.performedAt > rangeEnd) continue;
        if (t.batchId == null) continue;
        const cost = rollupCost(item.id, recipeMap, rawCostMap);
        const totalCostCents = cost.perYieldUnitCents * BigInt(Math.round(t.qtyDelta));
        rows.push({
          itemId: item.id,
          batchId: t.batchId,
          batchSize: t.qtyDelta,
          perUnitCostCents: cost.perYieldUnitCents,
          totalCostCents,
        });
      }
    }
    return { rows };
  }
}
