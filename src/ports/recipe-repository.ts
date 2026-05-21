import type { Recipe } from "@/domain/recipe/recipe";
export interface RecipeRepository {
  findActiveByItem(parentItemId: string): Promise<Recipe | null>;
  findById(id: string): Promise<Recipe | null>;
  save(recipe: Recipe): Promise<void>;
  publishVersion(parentItemId: string, newRecipe: Recipe): Promise<void>;
  buildGraph(): Promise<Map<string, string[]>>;
}
