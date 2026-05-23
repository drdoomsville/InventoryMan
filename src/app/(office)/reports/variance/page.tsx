import { requireOperator } from "@/lib/active-operator";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseTransactionLedger } from "@/infra/supabase/transaction-ledger";
import { VarianceReport } from "@/application/reports/variance-report";
import { ReportNav } from "../_ReportNav";
import { DateRangePicker } from "../_DateRangePicker";
import { resolveRange, formatCents } from "../_helpers";

export const dynamic = "force-dynamic";

export default async function VarianceReportPage({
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
    new VarianceReport(itemRepo, ledger).run(range.fromIso, range.toIso),
  ]);
  const itemName = new Map(items.map((i) => [i.id, i.name]));

  const totalAbsValue = report.rows.reduce(
    (s, r) => s + (r.valueCents < 0n ? -r.valueCents : r.valueCents),
    0n,
  );

  return (
    <div className="max-w-5xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Reports</h1>
      <ReportNav active="/reports/variance" />
      <h2 className="text-lg font-medium mb-2">Variance (recount adjustments)</h2>
      <DateRangePicker from={range.from} to={range.to} />
      {report.rows.length === 0 ? (
        <p className="text-gray-500">No recount adjustments in this range.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left text-sm">
              <th className="py-2 pr-4">Item</th>
              <th className="py-2 pr-4 text-right">Δ qty</th>
              <th className="py-2 pr-4 text-right">Δ value</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((r, i) => (
              <tr key={`${r.itemId}-${i}`} className="border-b">
                <td className="py-2 pr-4">{itemName.get(r.itemId) ?? r.itemId}</td>
                <td
                  className={`py-2 pr-4 text-right tabular-nums ${
                    r.delta < 0 ? "text-red-700" : "text-green-700"
                  }`}
                >
                  {r.delta > 0 ? "+" : ""}
                  {r.delta}
                </td>
                <td
                  className={`py-2 pr-4 text-right tabular-nums ${
                    r.valueCents < 0n ? "text-red-700" : "text-green-700"
                  }`}
                >
                  {formatCents(r.valueCents)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-medium">
              <td colSpan={2} className="py-2 pr-4 text-right">
                Total absolute swing
              </td>
              <td className="py-2 pr-4 text-right tabular-nums">
                {formatCents(totalAbsValue)}
              </td>
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  );
}
