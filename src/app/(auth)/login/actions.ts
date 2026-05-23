"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverClient } from "@/infra/supabase/client";

export async function login(formData: FormData) {
  const c = await serverClient();
  const { error } = await c.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) throw new Error(error.message);

  const { data: { user } } = await c.auth.getUser();
  if (!user) throw new Error("Sign-in succeeded but no user returned");

  const { data: profile } = await c
    .from("profiles")
    .select("role, full_name")
    .eq("user_id", user.id)
    .single();

  if (profile?.role !== "owner") {
    await c.auth.signOut();
    throw new Error(
      "Only the owner can use this login. Lead/staff: use the kitchen tablet."
    );
  }

  // Mirror the PIN flow: every page that gates on requireOperator() reads
  // active_operator_* cookies, so set them here too. Without this the Nav and
  // every admin/reports/recount page would see no operator and 403.
  const cookieJar = await cookies();
  const baseOpts = { httpOnly: true, sameSite: "strict" as const, maxAge: 60 * 60 };
  cookieJar.set("active_operator_id", user.id, baseOpts);
  cookieJar.set("active_operator_role", "owner", baseOpts);
  cookieJar.set("active_operator_name", profile.full_name ?? "Owner", {
    ...baseOpts,
    httpOnly: false,
  });

  redirect("/admin/items");
}
