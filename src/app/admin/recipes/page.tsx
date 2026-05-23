import Link from "next/link";
import { requireOperator } from "@/lib/active-operator";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseRecipeRepository } from "@/infra/supabase/recipe-repository";

export const dynamic = "force-dynamic";

export default async function AdminRecipesPage() {
  await requireOperator(["owner"]);
  const itemRepo = new SupabaseItemRepository();
  const recipeRepo = new SupabaseRecipeRepository();

  const items = await itemRepo.findAll();
  // Only prep/finished items have recipes (only they get prepped).
  const recipeCandidates = items
    .filter((i) => i.category === "prep" || i.category === "finished")
    .sort((a, b) => a.name.localeCompare(b.name));

  const withRecipe = await Promise.all(
    recipeCandidates.map(async (i) => ({
      item: i,
      recipe: await recipeRepo.findActiveByItem(i.id),
    })),
  );

  return (
    <div className="max-w-4xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Recipes</h1>
      {recipeCandidates.length === 0 ? (
        <p className="text-gray-500">
          No prep or finished items yet. Add one in <Link href="/admin/items" className="underline">Items</Link> first.
        </p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left text-sm">
              <th className="py-2 pr-4">Item</th>
              <th className="py-2 pr-4">Active version</th>
              <th className="py-2 pr-4">Components</th>
              <th className="py-2 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {withRecipe.map(({ item, recipe }) => (
              <tr key={item.id} className="border-b">
                <td className="py-2 pr-4 font-medium">{item.name}</td>
                <td className="py-2 pr-4 tabular-nums">
                  {recipe ? `v${recipe.version}` : "—"}
                </td>
                <td className="py-2 pr-4 text-sm text-gray-600">
                  {recipe
                    ? `${recipe.components.length} component${recipe.components.length === 1 ? "" : "s"}`
                    : "—"}
                </td>
                <td className="py-2 pr-4 text-right">
                  <Link
                    href={`/admin/recipes/${item.id}/edit`}
                    className="text-blue-700 hover:underline text-sm"
                  >
                    {recipe ? "Publish new version" : "Create recipe"}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
