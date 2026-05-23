import { readFileSync, existsSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { hash as argonHash } from "@node-rs/argon2";

// Load .env.local without bringing in a dotenv dep. Playwright doesn't run
// inside vite, so the env-loading we do in vitest.config.integration.ts
// doesn't apply here.
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !secret) {
  throw new Error("E2E seed needs NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY");
}

const admin: SupabaseClient = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});

export const OWNER = {
  email: "owner@e2e.local",
  password: "ownerpass1",
  fullName: "Owner",
  pin: "999999",
} as const;

export const LEAD = {
  email: "lead@e2e.local",
  password: "leadpass1",
  fullName: "Lead Cook",
  pin: "111111",
} as const;

export const STAFF = {
  email: "staff@e2e.local",
  password: "staffpass1",
  fullName: "Line Cook",
  pin: "222222",
} as const;

async function hashPin(pin: string) {
  return argonHash(pin, { memoryCost: 1 << 16, timeCost: 3, parallelism: 4 });
}

interface SeedUserSpec {
  email: string;
  password: string;
  fullName: string;
  role: "owner" | "lead" | "staff";
  pin: string | null;
}

async function clearAll() {
  const { error: rpcErr } = await admin.rpc("reset_app_state");
  if (rpcErr) throw rpcErr;
  const { data, error } = await admin.auth.admin.listUsers();
  if (error) throw error;
  for (const u of data.users) await admin.auth.admin.deleteUser(u.id);
}

async function createOne(u: SeedUserSpec): Promise<string> {
  const created = await admin.auth.admin.createUser({
    email: u.email,
    password: u.password,
    email_confirm: true,
  });
  if (created.error) throw new Error(`${u.email}: ${created.error.message}`);
  const pinHash = u.pin ? await hashPin(u.pin) : null;
  const insert = await admin.from("profiles").insert({
    user_id: created.data.user.id,
    full_name: u.fullName,
    role: u.role,
    pin_hash: pinHash,
    active: true,
  });
  if (insert.error) throw new Error(`profile ${u.email}: ${insert.error.message}`);
  return created.data.user.id;
}

export interface SeededUsers {
  ownerId: string;
  leadId: string;
  staffId: string;
}

// Wipes the DB and creates the three standard test users. Each spec's
// beforeAll calls this so specs have predictable starting state.
export async function seedUsers(): Promise<SeededUsers> {
  await clearAll();
  const ownerId = await createOne({ ...OWNER, role: "owner" });
  const leadId = await createOne({ ...LEAD, role: "lead" });
  const staffId = await createOne({ ...STAFF, role: "staff" });
  return { ownerId, leadId, staffId };
}

// Inserts a raw item directly, returning its id. Useful when a spec needs
// stock to act on without going through the admin UI.
export async function seedItem(
  name: string,
  category: "raw" | "prep" | "finished" | "supply" = "raw",
  unit = "kg",
  opts: { shelfLifeDays?: number; reorderMin?: number; reorderMax?: number } = {},
): Promise<string> {
  const { data, error } = await admin
    .from("items")
    .insert({
      name,
      category,
      unit,
      shelf_life_days: opts.shelfLifeDays ?? null,
      reorder_min: opts.reorderMin ?? null,
      reorder_max: opts.reorderMax ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return (data as { id: string }).id;
}
