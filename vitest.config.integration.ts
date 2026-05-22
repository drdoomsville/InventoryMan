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
      pool: "forks",
      sequence: { concurrent: false },
      hookTimeout: 60000,
      testTimeout: 30000,
    },
    resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  };
});
