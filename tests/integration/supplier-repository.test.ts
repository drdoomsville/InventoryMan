import { describe, it, expect, beforeAll } from "vitest";
import { resetDb, createTestUser } from "./setup";
import { SupabaseSupplierRepository } from "@/infra/supabase/supplier-repository";
import { Supplier } from "@/domain/supplier/supplier";

describe("SupabaseSupplierRepository", () => {
  beforeAll(async () => {
    await resetDb();
    await createTestUser("owner", "Owner");
  });

  it("save then findById round-trips with all fields", async () => {
    const repo = new SupabaseSupplierRepository();
    const id = crypto.randomUUID();
    await repo.save(
      Supplier.create({
        id,
        name: "Sysco",
        contact: "orders@sysco.example",
        notes: "Net 30",
      })
    );
    const got = await repo.findById(id);
    expect(got).not.toBeNull();
    expect(got!.name).toBe("Sysco");
    expect(got!.contact).toBe("orders@sysco.example");
    expect(got!.notes).toBe("Net 30");
    expect(got!.archived).toBe(false);
  });

  it("findById returns null when missing", async () => {
    const repo = new SupabaseSupplierRepository();
    expect(await repo.findById(crypto.randomUUID())).toBeNull();
  });

  it("findAll returns every supplier including archived", async () => {
    const repo = new SupabaseSupplierRepository();
    await repo.save(Supplier.create({ id: crypto.randomUUID(), name: "Active-Supplier" }));
    await repo.save(Supplier.create({ id: crypto.randomUUID(), name: "Archived-Supplier", archived: true }));
    const all = await repo.findAll();
    const names = all.map((s) => s.name);
    expect(names).toContain("Active-Supplier");
    expect(names).toContain("Archived-Supplier");
  });

  it("save twice updates existing", async () => {
    const repo = new SupabaseSupplierRepository();
    const id = crypto.randomUUID();
    await repo.save(Supplier.create({ id, name: "Original" }));
    await repo.save(Supplier.create({ id, name: "Renamed", notes: "added" }));
    const got = await repo.findById(id);
    expect(got!.name).toBe("Renamed");
    expect(got!.notes).toBe("added");
  });
});
