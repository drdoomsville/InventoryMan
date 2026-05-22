import { execSync } from "node:child_process";
import { serviceRoleClient } from "@/infra/supabase/client";

export function resetDb() {
  execSync("npx supabase db reset --yes", { stdio: "inherit" });
}

export async function createTestUser(role: "owner" | "lead" | "staff", fullName: string) {
  const c = serviceRoleClient();
  const { data: u, error } = await c.auth.admin.createUser({
    email: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`,
    password: "test-password-1234",
    email_confirm: true,
  });
  if (error) throw error;
  const userId = u.user.id;
  const { error: profileErr } = await c.from("profiles").insert({
    user_id: userId,
    full_name: fullName,
    role,
  });
  if (profileErr) throw profileErr;
  return u.user;
}
