import { describe, it, expect, beforeAll } from "vitest";
import { resetDb, createTestUser } from "./setup";
import { hashPin, verifyPin } from "@/infra/auth/pin-auth";
import { serviceRoleClient } from "@/infra/supabase/client";

describe("verifyPin (integration)", () => {
  let leadId: string;
  let staffId: string;
  let inactiveId: string;

  beforeAll(async () => {
    await resetDb();
    const lead = await createTestUser("lead", "Lead Cook");
    const staff = await createTestUser("staff", "Line Cook");
    const inactive = await createTestUser("staff", "Former Cook");
    leadId = lead.id;
    staffId = staff.id;
    inactiveId = inactive.id;

    const svc = serviceRoleClient();
    await svc.from("profiles").update({ pin_hash: await hashPin("111111") }).eq("user_id", leadId);
    await svc.from("profiles").update({ pin_hash: await hashPin("222222") }).eq("user_id", staffId);
    await svc
      .from("profiles")
      .update({ pin_hash: await hashPin("333333"), active: false })
      .eq("user_id", inactiveId);
  });

  it("returns the matching profile for a correct PIN", async () => {
    const op = await verifyPin("111111");
    expect(op).not.toBeNull();
    expect(op!.userId).toBe(leadId);
    expect(op!.role).toBe("lead");
    expect(op!.fullName).toBe("Lead Cook");
  });

  it("returns staff profile for staff PIN", async () => {
    const op = await verifyPin("222222");
    expect(op!.userId).toBe(staffId);
    expect(op!.role).toBe("staff");
  });

  it("returns null for a PIN that doesn't match any active profile", async () => {
    expect(await verifyPin("999999")).toBeNull();
  });

  it("ignores inactive profiles even if the PIN matches", async () => {
    expect(await verifyPin("333333")).toBeNull();
  });

  it("returns null for malformed input without hitting argon2", async () => {
    expect(await verifyPin("")).toBeNull();
    expect(await verifyPin("12345")).toBeNull();
    expect(await verifyPin("abcdef")).toBeNull();
  });
});
