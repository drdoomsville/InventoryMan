"use server";

import { redirect } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { Item } from "@/domain/item/item";
import type { ItemCategory } from "@/domain/item/category";
import { cryptoIds } from "@/infra/id-generator";

const CATEGORIES: ItemCategory[] = ["raw", "prep", "finished", "supply"];

function parseFormData(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "");
  if (!CATEGORIES.includes(category as ItemCategory)) {
    throw new Error("Category must be one of raw/prep/finished/supply");
  }
  const unit = String(formData.get("unit") ?? "").trim();
  const preferredSupplierIdRaw = String(formData.get("preferredSupplierId") ?? "");
  const reorderMinRaw = String(formData.get("reorderMin") ?? "");
  const reorderMaxRaw = String(formData.get("reorderMax") ?? "");
  const shelfLifeDaysRaw = String(formData.get("shelfLifeDays") ?? "");
  const archived = formData.get("archived") === "on";

  return {
    name,
    category: category as ItemCategory,
    unit,
    preferredSupplierId: preferredSupplierIdRaw || null,
    reorderMin: reorderMinRaw === "" ? null : Number(reorderMinRaw),
    reorderMax: reorderMaxRaw === "" ? null : Number(reorderMaxRaw),
    shelfLifeDays: shelfLifeDaysRaw === "" ? null : Number(shelfLifeDaysRaw),
    archived,
  };
}

export async function createItem(formData: FormData) {
  await requireOperator(["owner"]);
  const fields = parseFormData(formData);
  const item = Item.create({ id: cryptoIds.uuid(), ...fields });
  await new SupabaseItemRepository().save(item);
  redirect("/admin/items");
}

export async function updateItem(id: string, formData: FormData) {
  await requireOperator(["owner"]);
  const fields = parseFormData(formData);
  const item = Item.create({ id, ...fields });
  await new SupabaseItemRepository().save(item);
  redirect("/admin/items");
}

export async function toggleArchiveItem(id: string, archive: boolean) {
  await requireOperator(["owner"]);
  const repo = new SupabaseItemRepository();
  const existing = await repo.findById(id);
  if (!existing) throw new Error(`Item not found: ${id}`);
  const item = Item.create({
    id: existing.id,
    name: existing.name,
    category: existing.category,
    unit: existing.unit,
    preferredSupplierId: existing.preferredSupplierId,
    reorderMin: existing.reorderMin,
    reorderMax: existing.reorderMax,
    shelfLifeDays: existing.shelfLifeDays,
    archived: archive,
  });
  await repo.save(item);
  redirect("/admin/items");
}
