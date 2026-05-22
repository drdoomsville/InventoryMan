"use server";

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
    .select("role")
    .eq("user_id", user.id)
    .single();

  if (profile?.role !== "owner") {
    await c.auth.signOut();
    throw new Error(
      "Only the owner can use this login. Lead/staff: use the kitchen tablet."
    );
  }

  redirect("/admin");
}
