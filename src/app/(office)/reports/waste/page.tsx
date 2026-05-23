import { requireOperator } from "@/lib/active-operator";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseTransactionLedger } from "@/infra/supabase/transaction-ledger";
import { WasteReport } from "@/application/reports/waste-report";
import { ReportNav } from "../_ReportNav";
import { DateRangePicker } from "../_DateRangePicker";
import { resolveRange, formatCents } from "../_helpers";

export const dynamic = "force-dynamic";

export default async function WasteReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireOperator(["owner"]);
  const params = await searchParams;
  const range = resolveRange(params);

  const itemRepo = new SupabaseItemRepository();
  const ledger = new SupabaseTransactionLedger();
  const [items, report] = await Promise.all([
    itemRepo.findAll({ includeArchived: true }),
    new WasteReport(itemRepo, ledger).run(range.fromIso, range.toIso),
  ]);
  const itemName = new Map(items.map((i) => [i.id, i.name]));

  const totalValue = report.rows.reduce((s, r) => s + r.valueCents, 0n);

  return (
    <div className="max-w-5xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Reports</h1>
      <ReportNav active="/reports/waste" />
      <h2 className="text-lg font-medium mb-2">Waste</h2>
      <DateRangePicker from={range.from} to={range.to} />
      {report.rows.length === 0 ? (
        <p className="text-gray-500">No waste in this range.</p>
      ) : (
        <>
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b text-left text-sm">
                <th className="py-2 pr-4">Item</th>
                <th className="py-2 pr-4">Reason</th>
                <th className="py-2 pr-4 text-right">Qty</th>
                <th className="py-2 pr-4 text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((r, i) => (
                <tr key={`${r.itemId}-${r.reasonCode}-${i}`} className="border-b">
                  <td className="py-2 pr-4">{itemName.get(r.itemId) ?? r.itemId}</td>
                  <td className="py-2 pr-4">{r.reasonCode}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{r.totalQty}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">
                    {formatCents(r.valueCents)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-medium">
                <td colSpan={3} className="py-2 pr-4 text-right">
                  Total
                </td>
                <td className="py-2 pr-4 text-right tabular-nums">
                  {formatCents(totalValue)}
                </td>
              </tr>
            </tfoot>
          </table>
        </>
      )}
    </div>
  );
}
