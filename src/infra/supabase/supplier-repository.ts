import type { SupplierRepository } from "@/ports/supplier-repository";
import { Supplier } from "@/domain/supplier/supplier";
import { serviceRoleClient } from "./client";

export class SupabaseSupplierRepository implements SupplierRepository {
  private c = serviceRoleClient();

  async findById(id: string): Promise<Supplier | null> {
    const { data, error } = await this.c.from("suppliers").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return Supplier.create({
      id: data.id,
      name: data.name,
      contact: data.contact,
      notes: data.notes,
      archived: data.archived,
    });
  }

  async findAll(): Promise<Supplier[]> {
    const { data, error } = await this.c.from("suppliers").select("*");
    if (error) throw error;
    return data.map((d) =>
      Supplier.create({
        id: d.id,
        name: d.name,
        contact: d.contact,
        notes: d.notes,
        archived: d.archived,
      })
    );
  }

  async save(s: Supplier): Promise<void> {
    const { error } = await this.c.from("suppliers").upsert({
      id: s.id,
      name: s.name,
      contact: s.contact,
      notes: s.notes,
      archived: s.archived,
    });
    if (error) throw error;
  }
}
