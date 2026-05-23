import { notFound } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { SupabaseSupplierRepository } from "@/infra/supabase/supplier-repository";
import { SupplierForm } from "../../_SupplierForm";
import { updateSupplier } from "../../actions";

export const dynamic = "force-dynamic";

export default async function EditSupplierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOperator(["owner"]);
  const { id } = await params;
  const supplier = await new SupabaseSupplierRepository().findById(id);
  if (!supplier) notFound();

  const action = updateSupplier.bind(null, id);
  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Edit supplier</h1>
      <SupplierForm
        action={action}
        supplier={supplier}
        submitLabel="Save changes"
      />
    </div>
  );
}
