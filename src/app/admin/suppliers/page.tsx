import Link from "next/link";
import { requireOperator } from "@/lib/active-operator";
import { SupabaseSupplierRepository } from "@/infra/supabase/supplier-repository";
import { toggleArchiveSupplier } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminSuppliersPage() {
  await requireOperator(["owner"]);
  const suppliers = await new SupabaseSupplierRepository().findAll();
  suppliers.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="max-w-4xl mx-auto p-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-semibold">Suppliers</h1>
        <Link
          href="/admin/suppliers/new"
          className="px-3 py-2 bg-blue-600 text-white rounded text-sm font-medium"
        >
          New supplier
        </Link>
      </div>

      {suppliers.length === 0 ? (
        <p className="text-gray-500">No suppliers yet.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left text-sm">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Contact</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.map((s) => (
              <tr
                key={s.id}
                className={`border-b ${s.archived ? "text-gray-400" : ""}`}
              >
                <td className="py-2 pr-4 font-medium">{s.name}</td>
                <td className="py-2 pr-4 text-sm">{s.contact ?? "—"}</td>
                <td className="py-2 pr-4 text-sm">
                  {s.archived ? "archived" : "active"}
                </td>
                <td className="py-2 pr-4 text-right text-sm">
                  <div className="flex justify-end gap-3">
                    <Link
                      href={`/admin/suppliers/${s.id}/edit`}
                      className="text-blue-700 hover:underline"
                    >
                      Edit
                    </Link>
                    <form action={toggleArchiveSupplier.bind(null, s.id, !s.archived)}>
                      <button
                        type="submit"
                        className="text-gray-700 hover:underline"
                      >
                        {s.archived ? "Unarchive" : "Archive"}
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
