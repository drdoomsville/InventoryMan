"use server";

import { redirect } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { PublishRecipeVersion } from "@/application/publish-recipe-version";
import { SupabaseRecipeRepository } from "@/infra/supabase/recipe-repository";
import { cryptoIds } from "@/infra/id-generator";
import { isErr } from "@/lib/result";
import type { RecipeComponent } from "@/domain/recipe/recipe";

export async function publishRecipe(formData: FormData) {
  const op = await requireOperator(["owner"]);

  const parentItemId = String(formData.get("parentItemId") ?? "");
  const yieldQty = Number(formData.get("yieldQty") ?? 0);
  const yieldUnit = String(formData.get("yieldUnit") ?? "").trim();
  const componentsJson = String(formData.get("componentsJson") ?? "[]");

  if (!parentItemId) throw new Error("Parent item is required");
  if (yieldQty <= 0) throw new Error("Yield must be positive");
  if (!yieldUnit) throw new Error("Yield unit is required");

  let parsed: unknown;
  try {
    parsed = JSON.parse(componentsJson);
  } catch {
    throw new Error("Components payload is not valid JSON");
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("At least one component is required");
  }

  const components: RecipeComponent[] = parsed.map((raw, idx) => {
    const c = raw as Partial<RecipeComponent>;
    if (typeof c.childItemId !== "string" || !c.childItemId) {
      throw new Error(`Component ${idx + 1}: child item is required`);
    }
    const qty = typeof c.qty === "number" ? c.qty : Number(c.qty);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error(`Component ${idx + 1}: qty must be positive`);
    }
    if (typeof c.unit !== "string" || !c.unit) {
      throw new Error(`Component ${idx + 1}: unit is required`);
    }
    return {
      childItemId: c.childItemId,
      qty,
      unit: c.unit,
      sortOrder: typeof c.sortOrder === "number" ? c.sortOrder : idx,
    };
  });

  const useCase = new PublishRecipeVersion(
    new SupabaseRecipeRepository(),
    cryptoIds,
  );
  const result = await useCase.execute({
    parentItemId,
    yieldQty,
    yieldUnit,
    createdBy: op.userId,
    components,
  });
  if (isErr(result)) throw new Error(result.error);
  redirect("/admin/recipes");
}
