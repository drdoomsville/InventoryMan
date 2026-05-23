import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import path from "node:path";

export default defineConfig(({ mode }) => {
  // Load every env var from .env.local etc. (empty prefix), then mirror into
  // process.env so server-side modules like @/infra/config see them at import.
  const env = loadEnv(mode, process.cwd(), "");
  for (const [k, v] of Object.entries(env)) {
    if (process.env[k] === undefined) process.env[k] = v;
  }

  return {
    test: {
      environment: "node",
      include: ["tests/integration/**/*.test.ts"],
      // globalSetup runs `supabase db reset` once at the start of the run.
      // From there each test file's beforeAll calls a cheap RPC to wipe app
      // rows (see tests/integration/setup.ts), avoiding the per-file docker
      // restart that was causing 502 races in CI. Files still share one
      // local Supabase, so they must run serially or one file's TRUNCATE
      // mid-run wipes another's seeded rows.
      globalSetup: ["./tests/integration/global-setup.ts"],
      fileParallelism: false,
      sequence: { concurrent: false },
      hookTimeout: 30000,
      testTimeout: 30000,
    },
    resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  };
});
