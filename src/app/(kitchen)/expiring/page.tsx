import { SupabaseBatchRepository } from "@/infra/supabase/batch-repository";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";

export const dynamic = "force-dynamic";

function daysUntil(dateIso: string): number {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const target = new Date(`${dateIso}T00:00:00Z`);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function rowClass(days: number): string {
  if (days <= 0) return "bg-red-100 text-red-900";
  if (days === 1) return "bg-orange-100 text-orange-900";
  if (days === 2) return "bg-yellow-100 text-yellow-900";
  return "";
}

function urgencyLabel(days: number): string {
  if (days < 0) return `${-days}d ago`;
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days}d`;
}

export default async function ExpiringPage() {
  const batchRepo = new SupabaseBatchRepository();
  const itemRepo = new SupabaseItemRepository();

  const [batches, items] = await Promise.all([
    batchRepo.expiringWithin(2),
    itemRepo.findAll({ includeArchived: true }),
  ]);
  const itemById = new Map(items.map((i) => [i.id, i]));

  const enriched = batches
    .map((b) => ({
      id: b.id,
      itemName: itemById.get(b.itemId)?.name ?? "(unknown item)",
      unit: itemById.get(b.itemId)?.unit ?? "",
      qtyRemaining: b.qtyRemaining,
      prepDate: b.prepDate,
      expiryDate: b.expiryDate,
      days: daysUntil(b.expiryDate),
    }))
    .sort((a, b) => a.days - b.days);

  return (
    <div className="max-w-4xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Expiring soon</h1>
      {enriched.length === 0 ? (
        <p className="text-gray-500">No batches expiring in the next 2 days.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2 pr-4">Item</th>
              <th className="py-2 pr-4 text-right">Remaining</th>
              <th className="py-2 pr-4">Prepped</th>
              <th className="py-2 pr-4">Expires</th>
              <th className="py-2 pr-4">When</th>
            </tr>
          </thead>
          <tbody>
            {enriched.map((b) => (
              <tr key={b.id} className={`border-b ${rowClass(b.days)}`}>
                <td className="py-2 pr-4 font-medium">{b.itemName}</td>
                <td className="py-2 pr-4 text-right tabular-nums">
                  {b.qtyRemaining} {b.unit}
                </td>
                <td className="py-2 pr-4 tabular-nums">{b.prepDate}</td>
                <td className="py-2 pr-4 tabular-nums">{b.expiryDate}</td>
                <td className="py-2 pr-4">{urgencyLabel(b.days)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
