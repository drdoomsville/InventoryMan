import { notFound } from "next/navigation";
import { activeOperator, requireOperator } from "@/lib/active-operator";
import { SupabaseRecountRepository } from "@/infra/supabase/recount-repository";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { completeRecount } from "../actions";

export const dynamic = "force-dynamic";

export default async function RecountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOperator(["owner", "lead"]);
  const { id } = await params;

  const recountRepo = new SupabaseRecountRepository();
  const recount = await recountRepo.findById(id);
  if (!recount) notFound();

  const itemRepo = new SupabaseItemRepository();
  const items = (await itemRepo.findAll()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const withOnHand = await Promise.all(
    items.map(async (i) => ({ item: i, onHand: await itemRepo.onHand(i.id) })),
  );

  const op = await activeOperator();
  const canSignOff = op?.role === "owner";

  const submit = completeRecount.bind(null, id);

  return (
    <div className="max-w-3xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-2">Recount</h1>
      <p className="text-sm text-gray-600 mb-4">
        Started {recount.startedAt}
        {recount.isComplete && ` · completed ${recount.completedAt}`}
      </p>

      {recount.isComplete ? (
        <p className="p-3 bg-green-50 text-green-800 rounded">
          This recount is complete. Signed off by {recount.signedOffBy}.
        </p>
      ) : (
        <form action={submit} className="space-y-3">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b text-left text-sm">
                <th className="py-2 pr-4">Item</th>
                <th className="py-2 pr-4 text-right">System</th>
                <th className="py-2 pr-4 text-right">Counted</th>
              </tr>
            </thead>
            <tbody>
              {withOnHand.map(({ item, onHand }) => (
                <tr key={item.id} className="border-b">
                  <td className="py-2 pr-4">
                    {item.name}
                    <span className="text-gray-500"> ({item.unit})</span>
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums text-gray-600">
                    {onHand}
                  </td>
                  <td className="py-2 pr-4 text-right">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      name={`count.${item.id}`}
                      defaultValue={onHand}
                      className="w-24 p-2 border rounded text-right tabular-nums"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {canSignOff ? (
            <button
              type="submit"
              className="w-full min-h-12 bg-blue-600 text-white rounded font-medium"
            >
              Save &amp; sign off
            </button>
          ) : (
            <p className="p-3 bg-yellow-50 text-yellow-800 rounded text-sm">
              You can edit counts, but owner sign-off is required to apply
              adjustments. Switch to the owner account to complete this recount.
            </p>
          )}
        </form>
      )}
    </div>
  );
}
