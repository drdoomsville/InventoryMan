import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseRecipeRepository } from "@/infra/supabase/recipe-repository";
import { logPrep } from "./actions";

export const dynamic = "force-dynamic";

export default async function LogPrepPage() {
  const itemRepo = new SupabaseItemRepository();
  const recipeRepo = new SupabaseRecipeRepository();

  const items = await itemRepo.findAll();
  // Only prep/finished items with an active recipe can be prepped.
  const preppable = items.filter(
    (i) => i.category === "prep" || i.category === "finished",
  );
  const withActiveRecipes = (
    await Promise.all(
      preppable.map(async (i) => {
        const r = await recipeRepo.findActiveByItem(i.id);
        return r ? i : null;
      }),
    )
  )
    .filter((i): i is NonNullable<typeof i> => i != null)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Log prep</h1>
      {withActiveRecipes.length === 0 ? (
        <p className="text-gray-500">
          No prep or finished items with active recipes. Publish a recipe in
          Admin first.
        </p>
      ) : (
        <form action={logPrep} className="space-y-3">
          <label className="block">
            <span className="text-sm text-gray-700">Item</span>
            <select
              name="itemId"
              required
              defaultValue=""
              className="mt-1 w-full p-3 border rounded"
            >
              <option value="" disabled>
                — pick an item —
              </option>
              {withActiveRecipes.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm text-gray-700">Batch size</span>
            <input
              name="batchSize"
              type="number"
              step="0.01"
              min="0.01"
              required
              className="mt-1 w-full p-3 border rounded tabular-nums"
            />
          </label>

          <label className="block">
            <span className="text-sm text-gray-700">Notes</span>
            <textarea
              name="notes"
              rows={2}
              className="mt-1 w-full p-3 border rounded"
            />
          </label>

          <button
            type="submit"
            className="w-full min-h-12 bg-blue-600 text-white rounded font-medium"
          >
            Log prep
          </button>
        </form>
      )}
    </div>
  );
}
