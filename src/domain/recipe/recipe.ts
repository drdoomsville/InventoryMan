export interface RecipeComponent {
  childItemId: string; qty: number; unit: string; sortOrder: number;
}
export interface RecipeProps {
  id: string; parentItemId: string; version: number; isActive: boolean;
  yieldQty: number; yieldUnit: string; createdBy: string; components: RecipeComponent[];
}
export class Recipe {
  private constructor(private readonly p: RecipeProps) {}
  static create(p: RecipeProps): Recipe {
    if (p.yieldQty <= 0) throw new Error("yieldQty must be > 0");
    if (p.components.length === 0) throw new Error("Recipe must have at least one component");
    const seen = new Set<string>();
    for (const c of p.components) {
      if (seen.has(c.childItemId)) throw new Error(`Duplicate component: ${c.childItemId}`);
      seen.add(c.childItemId);
      if (c.qty <= 0) throw new Error(`Component qty must be > 0 for ${c.childItemId}`);
    }
    return new Recipe(p);
  }
  get id() { return this.p.id; } get parentItemId() { return this.p.parentItemId; }
  get version() { return this.p.version; } get isActive() { return this.p.isActive; }
  get yieldQty() { return this.p.yieldQty; } get yieldUnit() { return this.p.yieldUnit; }
  get createdBy() { return this.p.createdBy; }
  get components(): readonly RecipeComponent[] { return this.p.components; }
}
