"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyPin } from "@/infra/auth/pin-auth";

// Per-tablet rate limit: 5 wrong PINs in 60s -> 5-minute lockout. Keyed by a
// single id because v1 assumes one tablet per restaurant. This is in-process
// state, so it resets on deploy and doesn't share across serverless instances
// — acceptable for the v1 deployment, swap to a Supabase table later.
const attempts = new Map<string, { count: number; lockedUntil: number }>();
const WRONG_PIN_THRESHOLD = 5;
const LOCKOUT_MS = 5 * 60 * 1000;

export async function submitPin(formData: FormData) {
  const pin = String(formData.get("pin") ?? "");
  const key = "default-tablet";
  const a = attempts.get(key) ?? { count: 0, lockedUntil: 0 };

  if (Date.now() < a.lockedUntil) {
    throw new Error("Locked. Try again in a few minutes.");
  }

  const profile = await verifyPin(pin);
  if (!profile) {
    a.count += 1;
    if (a.count >= WRONG_PIN_THRESHOLD) {
      a.lockedUntil = Date.now() + LOCKOUT_MS;
      a.count = 0;
    }
    attempts.set(key, a);
    throw new Error("Invalid PIN");
  }

  attempts.set(key, { count: 0, lockedUntil: 0 });

  const cookieJar = await cookies();
  const baseOpts = { httpOnly: true, sameSite: "strict" as const, maxAge: 60 * 60 };
  cookieJar.set("active_operator_id", profile.userId, baseOpts);
  cookieJar.set("active_operator_role", profile.role, baseOpts);
  // Name is non-HttpOnly so the kitchen UI can show "Logged in as Jane" without
  // a round trip; it's also not security-sensitive on its own.
  cookieJar.set("active_operator_name", profile.fullName, {
    ...baseOpts,
    httpOnly: false,
  });

  redirect("/stock");
}

export async function clearOperator() {
  const cookieJar = await cookies();
  cookieJar.delete("active_operator_id");
  cookieJar.delete("active_operator_role");
  cookieJar.delete("active_operator_name");
  redirect("/pin");
}
