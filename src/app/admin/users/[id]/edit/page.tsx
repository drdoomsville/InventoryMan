import { notFound } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { serviceRoleClient } from "@/infra/supabase/client";
import { updateProfile } from "../../actions";

export const dynamic = "force-dynamic";

interface ProfileRow {
  user_id: string;
  full_name: string;
  role: "owner" | "lead" | "staff";
  pin_hash: string | null;
  active: boolean;
}

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOperator(["owner"]);
  const { id } = await params;

  const c = serviceRoleClient();
  const { data, error } = await c
    .from("profiles")
    .select("user_id, full_name, role, pin_hash, active")
    .eq("user_id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const profile = data as ProfileRow;

  const action = updateProfile.bind(null, id);

  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Edit user</h1>
      <form action={action} className="space-y-3">
        <label className="block">
          <span className="text-sm text-gray-700">Full name</span>
          <input
            name="fullName"
            required
            defaultValue={profile.full_name}
            className="mt-1 w-full p-3 border rounded"
          />
        </label>

        <label className="block">
          <span className="text-sm text-gray-700">Role</span>
          <select
            name="role"
            required
            defaultValue={profile.role}
            className="mt-1 w-full p-3 border rounded"
          >
            <option value="owner">owner</option>
            <option value="lead">lead</option>
            <option value="staff">staff</option>
          </select>
        </label>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="active"
            defaultChecked={profile.active}
            className="w-5 h-5"
          />
          <span className="text-sm text-gray-700">Active</span>
        </label>

        <div className="border-t pt-3">
          <label className="block">
            <span className="text-sm text-gray-700">
              Reset PIN (leave blank to keep current)
            </span>
            <input
              name="pin"
              pattern="\d{6}"
              inputMode="numeric"
              placeholder={profile.pin_hash ? "PIN is set" : "no PIN"}
              className="mt-1 w-full p-3 border rounded tabular-nums"
            />
          </label>
        </div>

        <button
          type="submit"
          className="w-full min-h-12 bg-blue-600 text-white rounded font-medium"
        >
          Save changes
        </button>
      </form>
    </div>
  );
}
