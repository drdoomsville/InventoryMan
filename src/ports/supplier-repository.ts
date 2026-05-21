import type { Supplier } from "@/domain/supplier/supplier";
export interface SupplierRepository {
  findById(id: string): Promise<Supplier | null>;
  findAll(): Promise<Supplier[]>;
  save(s: Supplier): Promise<void>;
}
