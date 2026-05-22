import { describe, it, expect, beforeAll } from "vitest";
import { resetDb, createTestUser } from "./setup";
import { SupabaseBatchRepository } from "@/infra/supabase/batch-repository";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { Batch } from "@/domain/batch/batch";
import { Item } from "@/domain/item/item";

describe("SupabaseBatchRepository", () => {
  let leadId: string;
  let itemId: string;

  beforeAll(async () => {
    await resetDb();
    const lead = await createTestUser("lead", "Lead Cook");
    leadId = lead.id;
    const items = new SupabaseItemRepository();
    itemId = crypto.randomUUID();
    await items.save(
      Item.create({ id: itemId, name: "Marinara", category: "prep", unit: "L", shelfLifeDays: 7 })
    );
  });

  it("save then findAvailableByItem returns batches sorted by prep_date ASC", async () => {
    const repo = new SupabaseBatchRepository();
    const b1 = Batch.create({
      id: crypto.randomUUID(),
      itemId,
      prepDate: "2026-05-20",
      expiryDate: "2026-05-27",
      qtyInitial: 5,
      preppedBy: leadId,
    });
    const b0 = Batch.create({
      id: crypto.randomUUID(),
      itemId,
      prepDate: "2026-05-18",
      expiryDate: "2026-05-25",
      qtyInitial: 3,
      preppedBy: leadId,
    });
    await repo.save(b1);
    await repo.save(b0);
    const found = await repo.findAvailableByItem(itemId);
    expect(found.map((b) => b.prepDate)).toEqual(["2026-05-18", "2026-05-20"]);
    expect(found[0].qtyRemaining).toBe(3);
    expect(found[1].qtyRemaining).toBe(5);
  });

  it("update reduces qty_remaining via the RPC", async () => {
    const repo = new SupabaseBatchRepository();
    const b = Batch.create({
      id: crypto.randomUUID(),
      itemId,
      prepDate: "2026-05-21",
      expiryDate: "2026-05-28",
      qtyInitial: 10,
      preppedBy: leadId,
    });
    await repo.save(b);
    const after = b.consume(4);
    await repo.update(after);
    const found = await repo.findAvailableByItem(itemId);
    const updated = found.find((x) => x.id === b.id);
    expect(updated!.qtyRemaining).toBe(6);
  });

  it("update on a missing batch raises", async () => {
    const repo = new SupabaseBatchRepository();
    const ghost = Batch.create({
      id: crypto.randomUUID(),
      itemId,
      prepDate: "2026-05-21",
      expiryDate: "2026-05-28",
      qtyInitial: 1,
      preppedBy: leadId,
    });
    await expect(repo.update(ghost)).rejects.toThrow(/not found/i);
  });

  it("findAvailableByItem excludes batches with qty_remaining = 0", async () => {
    const repo = new SupabaseBatchRepository();
    const b = Batch.create({
      id: crypto.randomUUID(),
      itemId,
      prepDate: "2026-05-19",
      expiryDate: "2026-05-26",
      qtyInitial: 2,
      preppedBy: leadId,
    });
    await repo.save(b);
    const emptied = b.consume(2);
    await repo.update(emptied);
    const found = await repo.findAvailableByItem(itemId);
    expect(found.find((x) => x.id === b.id)).toBeUndefined();
  });

  it("expiringWithin returns batches whose expiry_date is within N days", async () => {
    const repo = new SupabaseBatchRepository();
    const today = new Date();
    const soon = new Date(today);
    soon.setUTCDate(today.getUTCDate() + 2);
    const far = new Date(today);
    far.setUTCDate(today.getUTCDate() + 60);

    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const todayIso = iso(today);

    await repo.save(
      Batch.create({
        id: crypto.randomUUID(),
        itemId,
        prepDate: todayIso,
        expiryDate: iso(soon),
        qtyInitial: 1,
        preppedBy: leadId,
      })
    );
    await repo.save(
      Batch.create({
        id: crypto.randomUUID(),
        itemId,
        prepDate: todayIso,
        expiryDate: iso(far),
        qtyInitial: 1,
        preppedBy: leadId,
      })
    );

    const within7 = await repo.expiringWithin(7);
    const expiries = within7.map((b) => b.expiryDate);
    expect(expiries).toContain(iso(soon));
    expect(expiries).not.toContain(iso(far));
  });
});
