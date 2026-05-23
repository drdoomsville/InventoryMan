import type { Item } from "@/domain/item/item";
import type { Supplier } from "@/domain/supplier/supplier";

interface Props {
  action: (formData: FormData) => void | Promise<void>;
  suppliers: Supplier[];
  item?: Item;
  submitLabel: string;
}

export function ItemForm({ action, suppliers, item, submitLabel }: Props) {
  return (
    <form action={action} className="space-y-3">
      <label className="block">
        <span className="text-sm text-gray-700">Name</span>
        <input
          name="name"
          required
          defaultValue={item?.name ?? ""}
          className="mt-1 w-full p-3 border rounded"
        />
      </label>

      <label className="block">
        <span className="text-sm text-gray-700">Category</span>
        <select
          name="category"
          required
          defaultValue={item?.category ?? "raw"}
          className="mt-1 w-full p-3 border rounded"
        >
          <option value="raw">raw</option>
          <option value="prep">prep</option>
          <option value="finished">finished</option>
          <option value="supply">supply</option>
        </select>
      </label>

      <label className="block">
        <span className="text-sm text-gray-700">Unit (g, ml, ea, …)</span>
        <input
          name="unit"
          required
          defaultValue={item?.unit ?? ""}
          className="mt-1 w-full p-3 border rounded"
        />
      </label>

      <label className="block">
        <span className="text-sm text-gray-700">Preferred supplier</span>
        <select
          name="preferredSupplierId"
          defaultValue={item?.preferredSupplierId ?? ""}
          className="mt-1 w-full p-3 border rounded"
        >
          <option value="">— none —</option>
          {suppliers
            .filter((s) => !s.archived)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-sm text-gray-700">Reorder min</span>
          <input
            type="number"
            step="0.01"
            min="0"
            name="reorderMin"
            defaultValue={item?.reorderMin ?? ""}
            className="mt-1 w-full p-3 border rounded tabular-nums"
          />
        </label>
        <label className="block">
          <span className="text-sm text-gray-700">Reorder max</span>
          <input
            type="number"
            step="0.01"
            min="0"
            name="reorderMax"
            defaultValue={item?.reorderMax ?? ""}
            className="mt-1 w-full p-3 border rounded tabular-nums"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-sm text-gray-700">
          Shelf life (days) — required for prep / finished
        </span>
        <input
          type="number"
          step="1"
          min="1"
          name="shelfLifeDays"
          defaultValue={item?.shelfLifeDays ?? ""}
          className="mt-1 w-full p-3 border rounded tabular-nums"
        />
      </label>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="archived"
          defaultChecked={item?.archived ?? false}
          className="w-5 h-5"
        />
        <span className="text-sm text-gray-700">Archived</span>
      </label>

      <button
        type="submit"
        className="w-full min-h-12 bg-blue-600 text-white rounded font-medium"
      >
        {submitLabel}
      </button>
    </form>
  );
}
