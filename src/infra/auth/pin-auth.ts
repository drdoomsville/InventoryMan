import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import { serviceRoleClient } from "@/infra/supabase/client";

// Argon2id is @node-rs/argon2's default algorithm; explicit reference is
// avoided because it's a const enum and isolatedModules blocks that.
const ARGON2_OPTS = {
  memoryCost: 1 << 16,
  timeCost: 3,
  parallelism: 4,
};

export interface VerifiedOperator {
  userId: string;
  fullName: string;
  role: "lead" | "staff";
}

export async function hashPin(pin: string): Promise<string> {
  if (!/^\d{6}$/.test(pin)) throw new Error("PIN must be 6 digits");
  return argonHash(pin, ARGON2_OPTS);
}

export async function verifyPin(pin: string): Promise<VerifiedOperator | null> {
  if (!/^\d{6}$/.test(pin)) return null;
  const c = serviceRoleClient();
  const { data: profiles, error } = await c
    .from("profiles")
    .select("user_id, full_name, role, pin_hash")
    .not("pin_hash", "is", null)
    .eq("active", true);
  if (error) throw error;
  for (const p of profiles) {
    if (!p.pin_hash) continue;
    if (await argonVerify(p.pin_hash, pin)) {
      return {
        userId: p.user_id,
        fullName: p.full_name,
        role: p.role as "lead" | "staff",
      };
    }
  }
  return null;
}
