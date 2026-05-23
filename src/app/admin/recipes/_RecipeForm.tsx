"use client";

import { useMemo, useState } from "react";

export interface RecipeFormItem {
  id: string;
  name: string;
  unit: string;
}

export interface ComponentRow {
  childItemId: string;
  qty: number;
  unit: string;
  sortOrder: number;
}

export interface RecipeFormDefaults {
  yieldQty: number;
  yieldUnit: string;
  components: ComponentRow[];
}

interface Props {
  action: (formData: FormData) => void | Promise<void>;
  parentItemId: string;
  parentName: string;
  items: RecipeFormItem[];
  defaults?: RecipeFormDefaults;
  submitLabel: string;
}

export function RecipeForm({
  action,
  parentItemId,
  parentName,
  items,
  defaults,
  submitLabel,
}: Props) {
  const [yieldQty, setYieldQty] = useState<number>(defaults?.yieldQty ?? 1);
  const [yieldUnit, setYieldUnit] = useState<string>(defaults?.yieldUnit ?? "");
  const [components, setComponents] = useState<ComponentRow[]>(
    defaults?.components ?? [{ childItemId: "", qty: 1, unit: "", sortOrder: 0 }],
  );

  const otherItems = useMemo(
    () =>
      items
        .filter((i) => i.id !== parentItemId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [items, parentItemId],
  );
  const unitById = useMemo(
    () => new Map(items.map((i) => [i.id, i.unit])),
    [items],
  );

  const addRow = () =>
    setComponents((rows) => [
      ...rows,
      { childItemId: "", qty: 1, unit: "", sortOrder: rows.length },
    ]);
  const removeRow = (idx: number) =>
    setComponents((rows) =>
      rows
        .filter((_, i) => i !== idx)
        .map((c, i) => ({ ...c, sortOrder: i })),
    );
  const updateRow = (idx: number, patch: Partial<ComponentRow>) =>
    setComponents((rows) =>
      rows.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="parentItemId" value={parentItemId} />
      <input
        type="hidden"
        name="componentsJson"
        value={JSON.stringify(components)}
      />

      <div className="text-sm text-gray-600">
        Recipe for <span className="font-medium text-gray-900">{parentName}</span>
      </div>

      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <label className="block">
          <span className="text-sm text-gray-700">Yield qty</span>
          <input
            type="number"
            step="0.01"
            min="0.01"
            name="yieldQty"
            required
            value={yieldQty}
            onChange={(e) => setYieldQty(Number(e.target.value))}
            className="mt-1 w-full p-3 border rounded tabular-nums"
          />
        </label>
        <label className="block">
          <span className="text-sm text-gray-700">Unit</span>
          <input
            name="yieldUnit"
            required
            value={yieldUnit}
            onChange={(e) => setYieldUnit(e.target.value)}
            className="mt-1 w-full p-3 border rounded"
          />
        </label>
      </div>

      <div>
        <div className="flex justify-between items-center mb-2">
          <h2 className="font-medium">Components</h2>
          <button
            type="button"
            onClick={addRow}
            className="px-3 py-1 text-sm border rounded"
          >
            + Add component
          </button>
        </div>

        {components.length === 0 ? (
          <p className="text-sm text-gray-500">No components yet.</p>
        ) : (
          <div className="space-y-2">
            {components.map((c, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_5rem_5rem_2.5rem] gap-2 items-center"
              >
                <select
                  value={c.childItemId}
                  onChange={(e) => {
                    const childItemId = e.target.value;
                    const defaultUnit = unitById.get(childItemId) ?? c.unit;
                    updateRow(i, {
                      childItemId,
                      unit: c.unit || defaultUnit,
                    });
                  }}
                  className="p-2 border rounded"
                >
                  <option value="">— pick —</option>
                  {otherItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={c.qty}
                  onChange={(e) =>
                    updateRow(i, { qty: Number(e.target.value) })
                  }
                  className="p-2 border rounded tabular-nums"
                />
                <input
                  value={c.unit}
                  onChange={(e) => updateRow(i, { unit: e.target.value })}
                  placeholder="unit"
                  className="p-2 border rounded"
                />
                <button
                  type="button"
                  onClick={() => removeRow(i)}
                  className="text-red-600 hover:bg-red-50 rounded p-2"
                  aria-label={`Remove component ${i + 1}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        type="submit"
        className="w-full min-h-12 bg-blue-600 text-white rounded font-medium"
      >
        {submitLabel}
      </button>
    </form>
  );
}
