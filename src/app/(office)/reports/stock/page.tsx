import { requireOperator } from "@/lib/active-operator";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { StockReport } from "@/application/reports/stock-report";
import { ReportNav } from "../_ReportNav";

export const dynamic = "force-dynamic";

export default async function StockReportPage() {
  await requireOperator(["owner"]);
  const items = new SupabaseItemRepository();
  const { rows } = await new StockReport(items).run();
  rows.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="max-w-5xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Reports</h1>
      <ReportNav active="/reports/stock" />
      <h2 className="text-lg font-medium mb-2">Stock</h2>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b text-left text-sm">
            <th className="py-2 pr-4">Item</th>
            <th className="py-2 pr-4 text-right">On hand</th>
            <th className="py-2 pr-4 text-right">Reorder min</th>
            <th className="py-2 pr-4">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.itemId} className="border-b">
              <td className="py-2 pr-4">{r.name}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{r.onHand}</td>
              <td className="py-2 pr-4 text-right tabular-nums text-gray-500">
                {r.reorderMin ?? "—"}
              </td>
              <td className="py-2 pr-4">
                {r.belowReorderMin ? (
                  <span className="text-red-700 font-medium">below min</span>
                ) : (
                  <span className="text-gray-500">ok</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
