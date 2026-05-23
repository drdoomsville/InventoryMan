import { requireOperator } from "@/lib/active-operator";
import { SupplierForm } from "../_SupplierForm";
import { createSupplier } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewSupplierPage() {
  await requireOperator(["owner"]);
  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">New supplier</h1>
      <SupplierForm action={createSupplier} submitLabel="Create supplier" />
    </div>
  );
}
