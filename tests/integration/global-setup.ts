import { execSync } from "node:child_process";

// Runs once before any integration test file. The expensive parts —
// `supabase db reset` (recreate DB + apply migrations + seed) and waiting
// for the auth container to be reachable again — happen here.
//
// Per-file isolation is then handled cheaply by tests/integration/setup.ts
// via the reset_app_state() RPC (no container restart needed).

async function waitForAuthReady(url: string, timeoutMs = 180000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr: unknown;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/auth/v1/health`);
      if (res.ok) return;
      lastErr = new Error(`auth /health returned ${res.status}`);
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Auth never became ready: ${lastErr}`);
}

export async function setup() {
  execSync("npx supabase db reset --yes", { stdio: "inherit" });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL not set for integration globalSetup");
  await waitForAuthReady(url);
}

export async function teardown() {
  // Leave the local Supabase running; nothing to clean up here.
}
