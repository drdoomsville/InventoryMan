// One-off helper for the M6 manual smoke: clears any existing auth users and
// creates an owner + lead + staff with known credentials. NOT a fixture used
// by tests or production — run by hand: `npx tsx scripts/bootstrap-smoke-users.ts`.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { hash } from "@node-rs/argon2";

// Pull values from .env.local without bringing in a dotenv dep.
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !secret) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

const c = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function hashPin(pin: string) {
  return hash(pin, { memoryCost: 1 << 16, timeCost: 3, parallelism: 4 });
}

interface SeedUser {
  email: string;
  password: string;
  fullName: string;
  role: "owner" | "lead" | "staff";
  pin: string | null;
}

const USERS: SeedUser[] = [
  { email: "owner@local",  password: "ownerpass1",  fullName: "Owner",       role: "owner", pin: null },
  { email: "lead@local",   password: "leadpass1",   fullName: "Lead Cook",   role: "lead",  pin: "111111" },
  { email: "staff@local",  password: "staffpass1",  fullName: "Line Cook",   role: "staff", pin: "222222" },
];

async function clearExisting() {
  const { data, error } = await c.auth.admin.listUsers();
  if (error) throw error;
  for (const u of data.users) {
    await c.auth.admin.deleteUser(u.id);
  }
}

async function createOne(u: SeedUser) {
  const created = await c.auth.admin.createUser({
    email: u.email,
    password: u.password,
    email_confirm: true,
  });
  if (created.error) throw new Error(`create ${u.email}: ${created.error.message}`);
  const pinHash = u.pin ? await hashPin(u.pin) : null;
  const insert = await c.from("profiles").insert({
    user_id: created.data.user.id,
    full_name: u.fullName,
    role: u.role,
    pin_hash: pinHash,
    active: true,
  });
  if (insert.error) throw new Error(`profile ${u.email}: ${insert.error.message}`);
  console.log(`✓ ${u.role.padEnd(5)} ${u.email} ${u.pin ? `(PIN ${u.pin})` : "(email/pw)"}`);
}

async function main() {
  console.log("Clearing existing auth users + profiles…");
  await clearExisting();
  console.log("Seeding smoke-test users:");
  for (const u of USERS) await createOne(u);
  console.log("\nDone. Log in at /login with owner@local / ownerpass1.");
}

void main();
