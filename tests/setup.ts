import "@testing-library/jest-dom/vitest";

// Unit tests sometimes import modules that pull in @/infra/config, which
// validates Supabase env vars at module load. Provide placeholders so the
// import chain doesn't blow up; integration tests get real values via
// vitest.config.integration.ts (vite.loadEnv).
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://localhost:54321";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "unit-test-placeholder";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "unit-test-placeholder";
