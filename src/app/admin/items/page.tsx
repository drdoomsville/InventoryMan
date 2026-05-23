import Link from "next/link";
import { requireOperator } from "@/lib/active-operator";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseSupplierRepository } from "@/infra/supabase/supplier-repository";
import { toggleArchiveItem } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminItemsPage() {
  await requireOperator(["owner"]);
  const [items, suppliers] = await Promise.all([
    new SupabaseItemRepository().findAll({ includeArchived: true }),
    new SupabaseSupplierRepository().findAll(),
  ]);
  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
  items.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-semibold">Items</h1>
        <Link
          href="/admin/items/new"
          className="px-3 py-2 bg-blue-600 text-white rounded text-sm font-medium"
        >
          New item
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="text-gray-500">No items yet.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left text-sm">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Category</th>
              <th className="py-2 pr-4">Unit</th>
              <th className="py-2 pr-4">Supplier</th>
              <th className="py-2 pr-4 text-right">Min / Max</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr
                key={i.id}
                className={`border-b ${i.archived ? "text-gray-400" : ""}`}
              >
                <td className="py-2 pr-4 font-medium">{i.name}</td>
                <td className="py-2 pr-4 text-sm">{i.category}</td>
                <td className="py-2 pr-4 text-sm">{i.unit}</td>
                <td className="py-2 pr-4 text-sm">
                  {i.preferredSupplierId
                    ? supplierName.get(i.preferredSupplierId) ?? "—"
                    : "—"}
                </td>
                <td className="py-2 pr-4 text-right tabular-nums text-sm">
                  {i.reorderMin ?? "—"} / {i.reorderMax ?? "—"}
                </td>
                <td className="py-2 pr-4 text-sm">
                  {i.archived ? "archived" : "active"}
                </td>
                <td className="py-2 pr-4 text-right text-sm">
                  <div className="flex justify-end gap-3">
                    <Link
                      href={`/admin/items/${i.id}/edit`}
                      className="text-blue-700 hover:underline"
                    >
                      Edit
                    </Link>
                    <form action={toggleArchiveItem.bind(null, i.id, !i.archived)}>
                      <button
                        type="submit"
                        className="text-gray-700 hover:underline"
                      >
                        {i.archived ? "Unarchive" : "Archive"}
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
