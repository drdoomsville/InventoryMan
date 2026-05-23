import { createClient } from "@supabase/supabase-js";
import { serviceRoleClient } from "@/infra/supabase/client";
import { config } from "@/infra/config";

export const TEST_PASSWORD = "test-password-1234";

// Clears app rows + auth users. Cheap (~hundreds of ms) compared to a full
// `supabase db reset` (60+ s and restarts the auth container). The global
// setup file runs `db reset` exactly once at the start of the run; from then
// on this is the per-file isolation mechanism.
export async function resetDb() {
  const c = serviceRoleClient();

  const { error: rpcErr } = await c.rpc("reset_app_state");
  if (rpcErr) throw rpcErr;

  const { data, error } = await c.auth.admin.listUsers();
  if (error) throw error;
  for (const u of data.users) {
    const { error: delErr } = await c.auth.admin.deleteUser(u.id);
    if (delErr) throw delErr;
  }
}

export async function createTestUser(role: "owner" | "lead" | "staff", fullName: string) {
  const c = serviceRoleClient();
  const { data: u, error } = await c.auth.admin.createUser({
    email: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`,
    password: TEST_PASSWORD,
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

// Sign in as an existing user via the anon key. Returns a client whose JWT
// carries the user's auth.uid(), so RLS policies that reference auth_role()
// and auth.uid() apply.
export async function asUser(email: string) {
  const c = createClient(config.supabaseUrl, config.supabaseAnonKey);
  const { error } = await c.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  if (error) throw error;
  return c;
}
