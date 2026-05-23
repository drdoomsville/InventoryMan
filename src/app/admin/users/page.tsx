import Link from "next/link";
import { requireOperator } from "@/lib/active-operator";
import { serviceRoleClient } from "@/infra/supabase/client";
import { clearProfilePin } from "./actions";

export const dynamic = "force-dynamic";

interface ProfileRow {
  user_id: string;
  full_name: string;
  role: "owner" | "lead" | "staff";
  pin_hash: string | null;
  active: boolean;
}

export default async function AdminUsersPage() {
  await requireOperator(["owner"]);

  const c = serviceRoleClient();
  const { data, error } = await c
    .from("profiles")
    .select("user_id, full_name, role, pin_hash, active")
    .order("full_name");
  if (error) throw new Error(error.message);
  const profiles = (data ?? []) as ProfileRow[];

  return (
    <div className="max-w-4xl mx-auto p-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-semibold">Users</h1>
        <Link
          href="/admin/users/new"
          className="px-3 py-2 bg-blue-600 text-white rounded text-sm font-medium"
        >
          New user
        </Link>
      </div>

      {profiles.length === 0 ? (
        <p className="text-gray-500">No users yet.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b text-left text-sm">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2 pr-4">PIN</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((p) => (
              <tr
                key={p.user_id}
                className={`border-b ${!p.active ? "text-gray-400" : ""}`}
              >
                <td className="py-2 pr-4 font-medium">{p.full_name}</td>
                <td className="py-2 pr-4 text-sm">{p.role}</td>
                <td className="py-2 pr-4 text-sm">
                  {p.pin_hash ? "set" : "—"}
                </td>
                <td className="py-2 pr-4 text-sm">
                  {p.active ? "active" : "inactive"}
                </td>
                <td className="py-2 pr-4 text-right text-sm">
                  <div className="flex justify-end gap-3">
                    <Link
                      href={`/admin/users/${p.user_id}/edit`}
                      className="text-blue-700 hover:underline"
                    >
                      Edit
                    </Link>
                    {p.pin_hash && (
                      <form action={clearProfilePin.bind(null, p.user_id)}>
                        <button
                          type="submit"
                          className="text-gray-700 hover:underline"
                        >
                          Clear PIN
                        </button>
                      </form>
                    )}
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
