import { describe, it, expect } from "vitest";
import { PublishRecipeVersion } from "@/application/publish-recipe-version";
import { InMemoryRecipeRepository } from "../../fixtures/in-memory/recipe-repository";
import { Recipe } from "@/domain/recipe/recipe";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";

describe("PublishRecipeVersion", () => {
  it("creates v2, deactivates v1, rejects cycles", async () => {
    const repo = new InMemoryRecipeRepository();
    await repo.save(Recipe.create({
      id: "r1", parentItemId: "sauce", version: 1, isActive: true,
      yieldQty: 1, yieldUnit: "L", createdBy: "owner",
      components: [{ childItemId: "tomato", qty: 1, unit: "kg", sortOrder: 0 }],
    }));
    const uc = new PublishRecipeVersion(repo, new SeqIdGenerator());
    const result = await uc.execute({
      parentItemId: "sauce", yieldQty: 1, yieldUnit: "L", createdBy: "owner",
      components: [{ childItemId: "tomato", qty: 1.2, unit: "kg", sortOrder: 0 }],
    });
    expect(result._tag).toBe("ok");
    const active = await repo.findActiveByItem("sauce");
    expect(active?.version).toBe(2);
  });

  it("rejects cycle (recipe references itself transitively)", async () => {
    const repo = new InMemoryRecipeRepository();
    await repo.save(Recipe.create({
      id: "rA", parentItemId: "A", version: 1, isActive: true,
      yieldQty: 1, yieldUnit: "u", createdBy: "o",
      components: [{ childItemId: "B", qty: 1, unit: "u", sortOrder: 0 }],
    }));
    const uc = new PublishRecipeVersion(repo, new SeqIdGenerator());
    const result = await uc.execute({
      parentItemId: "B", yieldQty: 1, yieldUnit: "u", createdBy: "o",
      components: [{ childItemId: "A", qty: 1, unit: "u", sortOrder: 0 }],
    });
    expect(result._tag).toBe("err");
  });

  it("creates v1 when no prior recipe exists", async () => {
    const repo = new InMemoryRecipeRepository();
    const uc = new PublishRecipeVersion(repo, new SeqIdGenerator());
    const result = await uc.execute({
      parentItemId: "broth", yieldQty: 2, yieldUnit: "L", createdBy: "owner",
      components: [{ childItemId: "bones", qty: 1, unit: "kg", sortOrder: 0 }],
    });
    expect(result._tag).toBe("ok");
    const active = await repo.findActiveByItem("broth");
    expect(active?.version).toBe(1);
  });
});
