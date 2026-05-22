import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseSupplierRepository } from "@/infra/supabase/supplier-repository";
import { logPurchase } from "./actions";

export const dynamic = "force-dynamic";

export default async function LogPurchasePage() {
  const [items, suppliers] = await Promise.all([
    new SupabaseItemRepository().findAll(),
    new SupabaseSupplierRepository().findAll(),
  ]);
  // Purchases are typically raw/supply categories.
  const purchasable = items
    .filter((i) => i.category === "raw" || i.category === "supply")
    .sort((a, b) => a.name.localeCompare(b.name));
  const activeSuppliers = suppliers
    .filter((s) => !s.archived)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Log purchase</h1>
      <form action={logPurchase} className="space-y-3">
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
            {purchasable.map((i) => (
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
            defaultValue="1"
            required
            className="mt-1 w-full p-3 border rounded tabular-nums"
          />
        </label>

        <label className="block">
          <span className="text-sm text-gray-700">Unit cost ($)</span>
          <input
            name="unitCost"
            type="number"
            step="0.01"
            min="0"
            defaultValue="0"
            required
            className="mt-1 w-full p-3 border rounded tabular-nums"
          />
        </label>

        <label className="block">
          <span className="text-sm text-gray-700">Supplier</span>
          <select
            name="supplierId"
            defaultValue=""
            className="mt-1 w-full p-3 border rounded"
          >
            <option value="">— none —</option>
            {activeSuppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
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
          className="w-full min-h-12 bg-blue-600 text-white rounded font-medium"
        >
          Log purchase
        </button>
      </form>
    </div>
  );
}
