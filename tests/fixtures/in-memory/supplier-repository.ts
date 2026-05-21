import { SupplierRepository } from "@/ports/supplier-repository";
import { Supplier } from "@/domain/supplier/supplier";
export class InMemorySupplierRepository implements SupplierRepository {
  private suppliers = new Map<string, Supplier>();
  async findById(id: string) { return this.suppliers.get(id) ?? null; }
  async findAll() { return [...this.suppliers.values()]; }
  async save(s: Supplier) { this.suppliers.set(s.id, s); }
}
