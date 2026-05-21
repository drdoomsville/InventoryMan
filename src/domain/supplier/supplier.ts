export interface SupplierProps {
  id: string; name: string; contact?: string | null; notes?: string | null; archived?: boolean;
}
export class Supplier {
  private constructor(private readonly p: Required<SupplierProps>) {}
  static create(p: SupplierProps): Supplier {
    if (!p.name.trim()) throw new Error("Supplier.name required");
    return new Supplier({ id: p.id, name: p.name, contact: p.contact ?? null, notes: p.notes ?? null, archived: p.archived ?? false });
  }
  get id() { return this.p.id; } get name() { return this.p.name; }
  get contact() { return this.p.contact; } get notes() { return this.p.notes; }
  get archived() { return this.p.archived; }
}
