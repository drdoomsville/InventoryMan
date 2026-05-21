import { RecipeRepository } from "@/ports/recipe-repository";
import { Recipe } from "@/domain/recipe/recipe";
export class InMemoryRecipeRepository implements RecipeRepository {
  private recipes = new Map<string, Recipe>();
  async findActiveByItem(parentItemId: string) {
    return [...this.recipes.values()].find(r => r.parentItemId === parentItemId && r.isActive) ?? null;
  }
  async findById(id: string) { return this.recipes.get(id) ?? null; }
  async save(r: Recipe) { this.recipes.set(r.id, r); }
  async publishVersion(parentItemId: string, newRecipe: Recipe) {
    for (const [id, r] of this.recipes) {
      if (r.parentItemId === parentItemId && r.isActive) {
        this.recipes.delete(id);
      }
    }
    this.recipes.set(newRecipe.id, newRecipe);
  }
  async buildGraph() {
    const g = new Map<string, string[]>();
    for (const r of this.recipes.values()) {
      g.set(r.parentItemId, r.components.map(c => c.childItemId));
    }
    return g;
  }
}
