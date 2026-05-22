import { describe, it, expect, beforeAll } from "vitest";
import type { User } from "@supabase/supabase-js";
import { resetDb, createTestUser, asUser } from "./setup";
import { serviceRoleClient } from "@/infra/supabase/client";

describe("RLS per-role permission matrix", () => {
  let owner: User;
  let lead: User;
  let staff: User;
  let flourId: string;
  let sauceId: string;

  beforeAll(async () => {
    await resetDb();
    owner = await createTestUser("owner", "Owner");
    lead = await createTestUser("lead", "Lead");
    staff = await createTestUser("staff", "Staff");

    // Seed via service_role (bypasses RLS): two items, a purchase txn, an active recipe.
    const svc = serviceRoleClient();
    flourId = crypto.randomUUID();
    sauceId = crypto.randomUUID();
    await svc.from("items").insert([
      { id: flourId, name: "Flour", category: "raw", unit: "kg" },
      { id: sauceId, name: "Sauce", category: "prep", unit: "L", shelf_life_days: 3 },
    ]);
    await svc.from("stock_transactions").insert({
      id: crypto.randomUUID(),
      item_id: flourId,
      txn_type: "purchase",
      qty_delta: 10,
      unit_cost: 5.0,
      performed_by: owner.id,
      performed_at: new Date().toISOString(),
    });
    const recipeId = crypto.randomUUID();
    await svc.from("recipes").insert({
      id: recipeId,
      parent_item_id: sauceId,
      version: 1,
      is_active: true,
      yield_qty: 5,
      yield_unit: "L",
      created_by: owner.id,
    });
    await svc.from("recipe_components").insert({
      recipe_id: recipeId,
      child_item_id: flourId,
      qty: 1,
      unit: "kg",
      sort_order: 0,
    });
  });

  it("authenticated.SELECT on stock_transactions is blocked at the grants layer", async () => {
    const c = await asUser(staff.email!);
    const { data, error } = await c.from("stock_transactions").select("*");
    // The 0007 migration revoked SELECT for authenticated, so this returns a
    // permission error (not just empty rows from RLS).
    expect(error).not.toBeNull();
    expect(error!.message.toLowerCase()).toMatch(/permission|denied/);
    expect(data).toBeNull();
  });

  it("staff sees stock_transactions_safe rows but unit_cost is nulled", async () => {
    const c = await asUser(staff.email!);
    const { data, error } = await c.from("stock_transactions_safe").select("*");
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data!.length).toBe(1);
    expect(data![0].unit_cost).toBeNull();
  });

  it("owner sees stock_transactions_safe with unit_cost populated", async () => {
    const c = await asUser(owner.email!);
    const { data, error } = await c.from("stock_transactions_safe").select("*");
    expect(error).toBeNull();
    expect(data!.length).toBe(1);
    expect(Number(data![0].unit_cost)).toBe(5);
  });

  it("staff insert of recount_adjust is rejected by the txn_insert WITH CHECK", async () => {
    const c = await asUser(staff.email!);
    const { error } = await c.from("stock_transactions").insert({
      id: crypto.randomUUID(),
      item_id: flourId,
      txn_type: "recount_adjust",
      qty_delta: -1,
      performed_by: staff.id,
      performed_at: new Date().toISOString(),
    });
    expect(error).not.toBeNull();
    // Postgres RLS rejection surfaces as "new row violates row-level security policy"
    expect(error!.message.toLowerCase()).toMatch(/row-level security|policy/);
  });

  it("lead insert of recount_adjust succeeds", async () => {
    const c = await asUser(lead.email!);
    const { error } = await c.from("stock_transactions").insert({
      id: crypto.randomUUID(),
      item_id: flourId,
      txn_type: "recount_adjust",
      qty_delta: -1,
      performed_by: lead.id,
      performed_at: new Date().toISOString(),
    });
    expect(error).toBeNull();
  });

  it("staff insert of a regular sale succeeds (txn_insert allows owner/lead/staff)", async () => {
    const c = await asUser(staff.email!);
    const { error } = await c.from("stock_transactions").insert({
      id: crypto.randomUUID(),
      item_id: flourId,
      txn_type: "sale",
      qty_delta: -1,
      performed_by: staff.id,
      performed_at: new Date().toISOString(),
    });
    expect(error).toBeNull();
  });

  it("staff cannot read recipes (recipes_owner_only)", async () => {
    const c = await asUser(staff.email!);
    const { data, error } = await c.from("recipes").select("*");
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("owner can read recipes", async () => {
    const c = await asUser(owner.email!);
    const { data, error } = await c.from("recipes").select("*");
    expect(error).toBeNull();
    expect(data!.length).toBe(1);
    expect(data![0].parent_item_id).toBe(sauceId);
  });

  it("staff cannot INSERT an item (items_owner_write)", async () => {
    const c = await asUser(staff.email!);
    const { error } = await c.from("items").insert({
      id: crypto.randomUUID(),
      name: "Unauthorized",
      category: "raw",
      unit: "g",
    });
    expect(error).not.toBeNull();
  });

  it("non-owner cannot read other profiles, but can read self", async () => {
    const c = await asUser(staff.email!);
    const { data, error } = await c.from("profiles").select("*");
    expect(error).toBeNull();
    // profiles_self_read: USING (user_id = auth.uid() OR auth_role() = 'owner')
    expect(data!.length).toBe(1);
    expect(data![0].user_id).toBe(staff.id);
  });

  it("owner can read all profiles", async () => {
    const c = await asUser(owner.email!);
    const { data, error } = await c.from("profiles").select("*");
    expect(error).toBeNull();
    expect(data!.length).toBe(3);
  });
});
