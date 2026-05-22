import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { serviceRoleClient } from "@/infra/supabase/client";
import { logWaste } from "./actions";

export const dynamic = "force-dynamic";

interface WasteReason {
  id: string;
  label: string;
  color: string | null;
}

async function listWasteReasons(): Promise<WasteReason[]> {
  const c = serviceRoleClient();
  const { data, error } = await c
    .from("waste_reasons")
    .select("id, label, color")
    .order("label");
  if (error) throw error;
  return data as WasteReason[];
}

export default async function LogWastePage() {
  const [items, reasons] = await Promise.all([
    new SupabaseItemRepository().findAll(),
    listWasteReasons(),
  ]);
  const sortedItems = items.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Log waste</h1>
      <form action={logWaste} className="space-y-3">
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
            {sortedItems.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.unit})
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm text-gray-700">Quantity</span>
          <input
            name="qty"
            type="number"
            step="0.01"
            min="0.01"
            required
            className="mt-1 w-full p-3 border rounded tabular-nums"
          />
        </label>

        <label className="block">
          <span className="text-sm text-gray-700">Reason</span>
          <select
            name="reasonCode"
            required
            defaultValue=""
            className="mt-1 w-full p-3 border rounded"
          >
            <option value="" disabled>
              — pick a reason —
            </option>
            {reasons.map((r) => (
              <option key={r.id} value={r.label}>
                {r.label}
              </option>
            ))}
          </select>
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
          className="w-full min-h-12 bg-red-600 text-white rounded font-medium"
        >
          Log waste
        </button>
      </form>
    </div>
  );
}
