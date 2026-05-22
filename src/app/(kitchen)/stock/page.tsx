import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { StockReport } from "@/application/reports/stock-report";

export const dynamic = "force-dynamic";

export default async function StockPage() {
  const items = new SupabaseItemRepository();
  const { rows } = await new StockReport(items).run();

  // Below-reorder first, then alphabetical
  rows.sort((a, b) => {
    if (a.belowReorderMin !== b.belowReorderMin) return a.belowReorderMin ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="max-w-4xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Stock</h1>
      {rows.length === 0 ? (
        <p className="text-gray-500">No items yet.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2 pr-4">Item</th>
              <th className="py-2 pr-4 text-right">On hand</th>
              <th className="py-2 pr-4 text-right">Reorder min</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.itemId}
                className={`border-b ${r.belowReorderMin ? "bg-red-50" : ""}`}
              >
                <td className="py-2 pr-4">{r.name}</td>
                <td
                  className={`py-2 pr-4 text-right tabular-nums ${
                    r.belowReorderMin ? "text-red-700 font-semibold" : ""
                  }`}
                >
                  {r.onHand}
                </td>
                <td className="py-2 pr-4 text-right tabular-nums text-gray-500">
                  {r.reorderMin ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
