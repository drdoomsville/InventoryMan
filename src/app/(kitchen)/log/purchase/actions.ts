"use server";

import { redirect } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { LogPurchase } from "@/application/log-purchase";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { SupabaseTransactionLedger } from "@/infra/supabase/transaction-ledger";
import { systemClock } from "@/infra/clock";
import { cryptoIds } from "@/infra/id-generator";
import { isErr } from "@/lib/result";

export async function logPurchase(formData: FormData) {
  const op = await requireOperator(["owner", "lead", "staff"]);

  const itemId = String(formData.get("itemId") ?? "");
  const qty = Number(formData.get("qty") ?? 0);
  const unitCostDollars = Number(formData.get("unitCost") ?? 0);
  const supplierIdRaw = String(formData.get("supplierId") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();

  if (!itemId) throw new Error("Item is required");
  if (qty <= 0) throw new Error("Quantity must be positive");
  if (unitCostDollars < 0) throw new Error("Unit cost must be non-negative");

  const useCase = new LogPurchase(
    new SupabaseItemRepository(),
    new SupabaseTransactionLedger(),
    systemClock,
    cryptoIds,
  );

  const result = await useCase.execute({
    itemId,
    qty,
    unitCostCents: BigInt(Math.round(unitCostDollars * 100)),
    supplierId: supplierIdRaw || null,
    performedBy: op.userId,
    notes: notes || undefined,
  });

  if (isErr(result)) throw new Error(result.error);
  redirect("/stock");
}
