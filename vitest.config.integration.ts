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
      // All files share one local Supabase, and each file's beforeAll calls
      // `supabase db reset`. Parallel workers all try to reset the same
      // container at once and the Docker daemon refuses concurrent removes.
      // Disable file parallelism to force one file at a time.
      pool: "forks",
      fileParallelism: false,
      sequence: { concurrent: false },
      // `supabase db reset` alone can take 60-90s on GitHub-hosted runners
      // (slower disk + docker). Add headroom for the auth-health probe.
      hookTimeout: 180000,
      testTimeout: 30000,
    },
    resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  };
});
