import { RecipeRepository } from "@/ports/recipe-repository";
import { IdGenerator } from "@/ports/id-generator";
import { Recipe, RecipeComponent } from "@/domain/recipe/recipe";
import { detectCycle } from "@/domain/recipe/cycle-detector";
import { Result, ok, err } from "@/lib/result";

export interface PublishInput {
  parentItemId: string;
  yieldQty: number;
  yieldUnit: string;
  createdBy: string;
  components: RecipeComponent[];
}

export class PublishRecipeVersion {
  constructor(
    private recipes: RecipeRepository,
    private ids: IdGenerator,
  ) {}

  async execute(input: PublishInput): Promise<Result<{ recipeId: string }, string>> {
    const graph = await this.recipes.buildGraph();
    graph.set(input.parentItemId, input.components.map(c => c.childItemId));
    const cycle = detectCycle(graph, input.parentItemId);
    if (cycle) return err(`Recipe cycle: ${cycle.join(" -> ")}`);

    const existing = await this.recipes.findActiveByItem(input.parentItemId);
    const nextVersion = existing ? existing.version + 1 : 1;
    const newRecipe = Recipe.create({
      id: this.ids.uuid(),
      parentItemId: input.parentItemId,
      version: nextVersion,
      isActive: true,
      yieldQty: input.yieldQty,
      yieldUnit: input.yieldUnit,
      createdBy: input.createdBy,
      components: input.components,
    });
    await this.recipes.publishVersion(input.parentItemId, newRecipe);
    return ok({ recipeId: newRecipe.id });
  }
}
