import { requireOperator } from "@/lib/active-operator";
import { startRecount } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewRecountPage() {
  await requireOperator(["owner", "lead"]);
  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Start recount</h1>
      <p className="text-sm text-gray-600 mb-4">
        Starts a fresh recount session and takes you to the line-by-line entry
        page. Owner sign-off is required to apply adjustments.
      </p>
      <form action={startRecount}>
        <button
          type="submit"
          className="w-full min-h-12 bg-blue-600 text-white rounded font-medium"
        >
          Start recount
        </button>
      </form>
    </div>
  );
}
