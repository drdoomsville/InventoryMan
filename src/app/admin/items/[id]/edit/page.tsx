import { notFound } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseSupplierRepository } from "@/infra/supabase/supplier-repository";
import { ItemForm } from "../../_ItemForm";
import { updateItem } from "../../actions";

export const dynamic = "force-dynamic";

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOperator(["owner"]);
  const { id } = await params;
  const [item, suppliers] = await Promise.all([
    new SupabaseItemRepository().findById(id),
    new SupabaseSupplierRepository().findAll(),
  ]);
  if (!item) notFound();

  const action = updateItem.bind(null, id);
  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Edit item</h1>
      <ItemForm
        action={action}
        suppliers={suppliers}
        item={item}
        submitLabel="Save changes"
      />
    </div>
  );
}
