import { execSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { serviceRoleClient } from "@/infra/supabase/client";
import { config } from "@/infra/config";

export const TEST_PASSWORD = "test-password-1234";

// `supabase db reset` returns once it has issued the container restart, but
// on slower hosts (notably the GitHub-hosted runner) the GoTrue auth container
// can still 502 for a few seconds afterwards. Poll its health endpoint until
// it answers cleanly before letting tests proceed.
async function waitForAuthReady(timeoutMs = 180000) {
  const url = `${config.supabaseUrl}/auth/v1/health`;
  const deadline = Date.now() + timeoutMs;
  let lastErr: unknown;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
      lastErr = new Error(`auth /health returned ${res.status}`);
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Auth never became ready: ${lastErr}`);
}

export async function resetDb() {
  execSync("npx supabase db reset --yes", { stdio: "inherit" });
  await waitForAuthReady();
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
