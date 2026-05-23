import { requireOperator } from "@/lib/active-operator";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseSupplierRepository } from "@/infra/supabase/supplier-repository";
import { SuggestReorder } from "@/application/suggest-reorder";
import { isErr } from "@/lib/result";
import { CopyButton } from "@/ui/CopyButton";

export const dynamic = "force-dynamic";

export default async function ReorderPage() {
  await requireOperator(["owner", "lead"]);

  const itemRepo = new SupabaseItemRepository();
  const result = await new SuggestReorder(itemRepo).execute();
  if (isErr(result)) throw new Error(result.error);
  const suggestions = result.value;

  const [items, suppliers] = await Promise.all([
    itemRepo.findAll({ includeArchived: true }),
    new SupabaseSupplierRepository().findAll(),
  ]);
  const itemById = new Map(items.map((i) => [i.id, i]));
  const supplierById = new Map(suppliers.map((s) => [s.id, s]));

  return (
    <div className="max-w-3xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-4">Reorder suggestions</h1>
      {suggestions.length === 0 ? (
        <p className="text-gray-500">
          Nothing is below its reorder min right now.
        </p>
      ) : (
        <div className="space-y-6">
          {suggestions.map((sug) => {
            const supplier =
              sug.supplierId != null ? supplierById.get(sug.supplierId) : null;
            const heading = supplier?.name ?? "No preferred supplier";
            const formatted = sug.lines
              .map((l) => {
                const i = itemById.get(l.itemId);
                const unit = i?.unit ? ` ${i.unit}` : "";
                return `- ${l.qty}${unit} ${i?.name ?? l.itemId}`;
              })
              .join("\n");
            const emailBody = `Hi ${heading},\n\nCould we please order:\n${formatted}\n\nThanks.`;

            return (
              <section
                key={sug.supplierId ?? "__none"}
                className="border rounded p-4 space-y-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-lg font-medium">{heading}</h2>
                  <CopyButton text={emailBody} label="Copy email" />
                </div>
                <ul className="text-sm space-y-1">
                  {sug.lines.map((l) => {
                    const i = itemById.get(l.itemId);
                    return (
                      <li key={l.itemId} className="flex justify-between">
                        <span>{i?.name ?? l.itemId}</span>
                        <span className="tabular-nums text-gray-700">
                          {l.qty}
                          {i?.unit ? ` ${i.unit}` : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
