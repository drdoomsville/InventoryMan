import type { Supplier } from "@/domain/supplier/supplier";

interface Props {
  action: (formData: FormData) => void | Promise<void>;
  supplier?: Supplier;
  submitLabel: string;
}

export function SupplierForm({ action, supplier, submitLabel }: Props) {
  return (
    <form action={action} className="space-y-3">
      <label className="block">
        <span className="text-sm text-gray-700">Name</span>
        <input
          name="name"
          required
          defaultValue={supplier?.name ?? ""}
          className="mt-1 w-full p-3 border rounded"
        />
      </label>

      <label className="block">
        <span className="text-sm text-gray-700">Contact (email / phone)</span>
        <input
          name="contact"
          defaultValue={supplier?.contact ?? ""}
          className="mt-1 w-full p-3 border rounded"
        />
      </label>

      <label className="block">
        <span className="text-sm text-gray-700">Notes</span>
        <textarea
          name="notes"
          rows={3}
          defaultValue={supplier?.notes ?? ""}
          className="mt-1 w-full p-3 border rounded"
        />
      </label>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="archived"
          defaultChecked={supplier?.archived ?? false}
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
