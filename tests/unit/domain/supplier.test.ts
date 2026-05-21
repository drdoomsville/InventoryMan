import { describe, it, expect } from "vitest";
import { Supplier } from "@/domain/supplier/supplier";

describe("Supplier", () => {
  it("creates with name", () => {
    const s = Supplier.create({ id: "s1", name: "Sysco" });
    expect(s.name).toBe("Sysco");
    expect(s.archived).toBe(false);
  });
  it("rejects empty name", () => {
    expect(() => Supplier.create({ id: "s2", name: "  " })).toThrow();
  });
});
