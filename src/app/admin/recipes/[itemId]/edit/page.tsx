import { notFound } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseRecipeRepository } from "@/infra/supabase/recipe-repository";
import { RecipeForm } from "../../_RecipeForm";
import type { RecipeFormDefaults } from "../../_RecipeForm";
import { publishRecipe } from "../../actions";

export const dynamic = "force-dynamic";

export default async function EditRecipePage({
  params,
}: {
  params: Promise<{ itemId: string }>;
}) {
  await requireOperator(["owner"]);
  const { itemId } = await params;

  const itemRepo = new SupabaseItemRepository();
  const recipeRepo = new SupabaseRecipeRepository();
  const [parent, items, existing] = await Promise.all([
    itemRepo.findById(itemId),
    itemRepo.findAll(),
    recipeRepo.findActiveByItem(itemId),
  ]);

  if (!parent) notFound();
  if (parent.category !== "prep" && parent.category !== "finished") {
    return (
      <div className="max-w-md mx-auto p-4">
        <h1 className="text-2xl font-semibold mb-2">Edit recipe</h1>
        <p className="text-red-700">
          Only prep and finished items can have recipes. <strong>{parent.name}</strong> is {parent.category}.
        </p>
      </div>
    );
  }

  const defaults: RecipeFormDefaults | undefined = existing
    ? {
        yieldQty: existing.yieldQty,
        yieldUnit: existing.yieldUnit,
        components: existing.components.map((c) => ({
          childItemId: c.childItemId,
          qty: c.qty,
          unit: c.unit,
          sortOrder: c.sortOrder,
        })),
      }
    : undefined;

  return (
    <div className="max-w-2xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">
        {existing ? `Publish recipe v${existing.version + 1}` : "Create recipe"}
      </h1>
      <RecipeForm
        action={publishRecipe}
        parentItemId={parent.id}
        parentName={parent.name}
        items={items.map((i) => ({ id: i.id, name: i.name, unit: i.unit }))}
        defaults={defaults}
        submitLabel={existing ? "Publish new version" : "Create recipe"}
      />
    </div>
  );
}
