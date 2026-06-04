"use server";

import { redirect } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { PrepBatch } from "@/application/prep-batch";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseRecipeRepository } from "@/infra/supabase/recipe-repository";
import { SupabaseBatchRepository } from "@/infra/supabase/batch-repository";
import { SupabaseTransactionLedger } from "@/infra/supabase/transaction-ledger";
import { systemClock } from "@/infra/clock";
import { cryptoIds } from "@/infra/id-generator";
import { isErr } from "@/lib/result";

export async function logPrep(formData: FormData) {
  const op = await requireOperator(["owner", "lead", "staff"]);

  const itemId = String(formData.get("itemId") ?? "");
  const batchSize = Number(formData.get("batchSize") ?? 0);
  const notes = String(formData.get("notes") ?? "").trim();

  if (!itemId) throw new Error("Item is required");
  if (!Number.isFinite(batchSize) || batchSize <= 0) throw new Error("Batch size must be a positive number");

  const useCase = new PrepBatch(
    new SupabaseItemRepository(),
    new SupabaseRecipeRepository(),
    new SupabaseBatchRepository(),
    new SupabaseTransactionLedger(),
    systemClock,
    cryptoIds,
  );

  const result = await useCase.execute({
    itemId,
    batchSize,
    preppedBy: op.userId,
    notes: notes || undefined,
  });

  if (isErr(result)) throw new Error(result.error);
  redirect("/stock");
}
