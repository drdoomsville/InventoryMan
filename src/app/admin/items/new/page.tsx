import { requireOperator } from "@/lib/active-operator";
import { SupabaseSupplierRepository } from "@/infra/supabase/supplier-repository";
import { ItemForm } from "../_ItemForm";
import { createItem } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewItemPage() {
  await requireOperator(["owner"]);
  const suppliers = await new SupabaseSupplierRepository().findAll();
  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">New item</h1>
      <ItemForm
        action={createItem}
        suppliers={suppliers}
        submitLabel="Create item"
      />
    </div>
  );
}
