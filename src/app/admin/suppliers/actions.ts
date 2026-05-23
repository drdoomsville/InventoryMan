"use server";

import { redirect } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { SupabaseSupplierRepository } from "@/infra/supabase/supplier-repository";
import { Supplier } from "@/domain/supplier/supplier";
import { cryptoIds } from "@/infra/id-generator";

function parseFormData(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const contact = String(formData.get("contact") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const archived = formData.get("archived") === "on";
  return { name, contact, notes, archived };
}

export async function createSupplier(formData: FormData) {
  await requireOperator(["owner"]);
  const fields = parseFormData(formData);
  await new SupabaseSupplierRepository().save(
    Supplier.create({ id: cryptoIds.uuid(), ...fields }),
  );
  redirect("/admin/suppliers");
}

export async function updateSupplier(id: string, formData: FormData) {
  await requireOperator(["owner"]);
  const fields = parseFormData(formData);
  await new SupabaseSupplierRepository().save(Supplier.create({ id, ...fields }));
  redirect("/admin/suppliers");
}

export async function toggleArchiveSupplier(id: string, archive: boolean) {
  await requireOperator(["owner"]);
  const repo = new SupabaseSupplierRepository();
  const existing = await repo.findById(id);
  if (!existing) throw new Error(`Supplier not found: ${id}`);
  await repo.save(
    Supplier.create({
      id: existing.id,
      name: existing.name,
      contact: existing.contact,
      notes: existing.notes,
      archived: archive,
    }),
  );
  redirect("/admin/suppliers");
}
