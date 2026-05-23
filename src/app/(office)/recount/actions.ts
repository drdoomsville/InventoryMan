"use server";

import { redirect } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { StartRecount } from "@/application/start-recount";
import { CompleteRecount } from "@/application/complete-recount";
import { SupabaseRecountRepository } from "@/infra/supabase/recount-repository";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseTransactionLedger } from "@/infra/supabase/transaction-ledger";
import { systemClock } from "@/infra/clock";
import { cryptoIds } from "@/infra/id-generator";
import { isErr } from "@/lib/result";

export async function startRecount() {
  const op = await requireOperator(["owner", "lead"]);
  const useCase = new StartRecount(
    new SupabaseRecountRepository(),
    systemClock,
    cryptoIds,
  );
  const result = await useCase.execute({ performedBy: op.userId });
  if (isErr(result)) throw new Error(result.error);
  redirect(`/recount/${result.value.recountId}`);
}

export async function completeRecount(recountId: string, formData: FormData) {
  // Sign-off is owner-only per spec section 2.
  const op = await requireOperator(["owner"]);

  const lines: { itemId: string; countedQty: number }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("count.")) continue;
    const itemId = key.slice("count.".length);
    const countedQty = Number(value);
    if (!Number.isFinite(countedQty) || countedQty < 0) {
      throw new Error(`Invalid count for ${itemId}`);
    }
    lines.push({ itemId, countedQty });
  }

  if (lines.length === 0) throw new Error("No counts submitted");

  const useCase = new CompleteRecount(
    new SupabaseItemRepository(),
    new SupabaseRecountRepository(),
    new SupabaseTransactionLedger(),
    systemClock,
    cryptoIds,
  );

  const result = await useCase.execute({
    recountId,
    signedOffBy: op.userId,
    lines,
  });
  if (isErr(result)) throw new Error(result.error);
  redirect("/reports/variance");
}
