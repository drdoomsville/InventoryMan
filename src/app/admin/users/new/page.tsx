import { requireOperator } from "@/lib/active-operator";
import { createUserAndProfile } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewUserPage() {
  await requireOperator(["owner"]);
  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">New user</h1>
      <p className="text-sm text-gray-600 mb-4">
        Every user needs a Supabase Auth account. Owner-role users sign in via
        email/password; lead and staff sign in via PIN on the kitchen tablet.
        The email/password is still required for everyone (the auth row is
        what attribution hangs off).
      </p>
      <form action={createUserAndProfile} className="space-y-3">
        <label className="block">
          <span className="text-sm text-gray-700">Full name</span>
          <input
            name="fullName"
            required
            className="mt-1 w-full p-3 border rounded"
          />
        </label>

        <label className="block">
          <span className="text-sm text-gray-700">Role</span>
          <select
            name="role"
            required
            defaultValue="staff"
            className="mt-1 w-full p-3 border rounded"
          >
            <option value="owner">owner</option>
            <option value="lead">lead</option>
            <option value="staff">staff</option>
          </select>
        </label>

        <label className="block">
          <span className="text-sm text-gray-700">Email</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="off"
            className="mt-1 w-full p-3 border rounded"
          />
        </label>

        <label className="block">
          <span className="text-sm text-gray-700">Password (min 8 chars)</span>
          <input
            type="password"
            name="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="mt-1 w-full p-3 border rounded"
          />
        </label>

        <label className="block">
          <span className="text-sm text-gray-700">PIN (6 digits, optional)</span>
          <input
            name="pin"
            pattern="\d{6}"
            inputMode="numeric"
            placeholder="e.g. 482301"
            className="mt-1 w-full p-3 border rounded tabular-nums"
          />
          <span className="text-xs text-gray-500">
            Required for lead/staff to sign in on the kitchen tablet.
          </span>
        </label>

        <button
          type="submit"
          className="w-full min-h-12 bg-blue-600 text-white rounded font-medium"
        >
          Create user
        </button>
      </form>
    </div>
  );
}
