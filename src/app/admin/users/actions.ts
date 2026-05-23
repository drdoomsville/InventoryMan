"use server";

import { redirect } from "next/navigation";
import { requireOperator } from "@/lib/active-operator";
import { serviceRoleClient } from "@/infra/supabase/client";
import { hashPin } from "@/infra/auth/pin-auth";

type Role = "owner" | "lead" | "staff";
const ROLES: Role[] = ["owner", "lead", "staff"];

function isRole(value: string): value is Role {
  return (ROLES as string[]).includes(value);
}

export async function createUserAndProfile(formData: FormData) {
  await requireOperator(["owner"]);

  const fullName = String(formData.get("fullName") ?? "").trim();
  const role = String(formData.get("role") ?? "");
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const pin = String(formData.get("pin") ?? "").trim();

  if (!fullName) throw new Error("Name is required");
  if (!isRole(role)) throw new Error("Role must be owner, lead, or staff");
  if (!email) throw new Error("Email is required");
  if (password.length < 8) throw new Error("Password must be at least 8 characters");

  const c = serviceRoleClient();
  const { data: created, error: userErr } = await c.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (userErr) throw new Error(`Could not create auth user: ${userErr.message}`);

  const pinHash = pin ? await hashPin(pin) : null;
  const { error: profErr } = await c.from("profiles").insert({
    user_id: created.user.id,
    full_name: fullName,
    role,
    pin_hash: pinHash,
    active: true,
  });
  if (profErr) {
    // Roll back the auth user so we don't leave a dangling record.
    await c.auth.admin.deleteUser(created.user.id);
    throw new Error(`Could not save profile: ${profErr.message}`);
  }

  redirect("/admin/users");
}

export async function updateProfile(userId: string, formData: FormData) {
  await requireOperator(["owner"]);

  const fullName = String(formData.get("fullName") ?? "").trim();
  const role = String(formData.get("role") ?? "");
  const active = formData.get("active") === "on";
  const newPin = String(formData.get("pin") ?? "").trim();

  if (!fullName) throw new Error("Name is required");
  if (!isRole(role)) throw new Error("Role must be owner, lead, or staff");

  const patch: Record<string, unknown> = { full_name: fullName, role, active };
  if (newPin) patch.pin_hash = await hashPin(newPin);

  const c = serviceRoleClient();
  const { error } = await c.from("profiles").update(patch).eq("user_id", userId);
  if (error) throw new Error(error.message);

  redirect("/admin/users");
}

export async function clearProfilePin(userId: string) {
  await requireOperator(["owner"]);
  const c = serviceRoleClient();
  const { error } = await c
    .from("profiles")
    .update({ pin_hash: null })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  redirect("/admin/users");
}
