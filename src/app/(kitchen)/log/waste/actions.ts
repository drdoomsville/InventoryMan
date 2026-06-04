"use server";

import { redirect } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { LogWaste } from "@/application/log-waste";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseBatchRepository } from "@/infra/supabase/batch-repository";
import { SupabaseTransactionLedger } from "@/infra/supabase/transaction-ledger";
import { systemClock } from "@/infra/clock";
import { cryptoIds } from "@/infra/id-generator";
import { isErr } from "@/lib/result";

export async function logWaste(formData: FormData) {
  const op = await requireOperator(["owner", "lead", "staff"]);

  const itemId = String(formData.get("itemId") ?? "");
  const qty = Number(formData.get("qty") ?? 0);
  const reasonCode = String(formData.get("reasonCode") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();

  if (!itemId) throw new Error("Item is required");
  if (!Number.isFinite(qty) || qty <= 0) throw new Error("Quantity must be a positive number");
  if (!reasonCode) throw new Error("Reason is required");

  const useCase = new LogWaste(
    new SupabaseItemRepository(),
    new SupabaseBatchRepository(),
    new SupabaseTransactionLedger(),
    systemClock,
    cryptoIds,
  );

  const result = await useCase.execute({
    itemId,
    qty,
    reasonCode,
    performedBy: op.userId,
    notes: notes || undefined,
  });

  if (isErr(result)) throw new Error(result.error);
  redirect("/stock");
}
