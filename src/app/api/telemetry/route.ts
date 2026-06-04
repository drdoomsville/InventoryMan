import { NextResponse } from "next/server";
import { z } from "zod";
import { serviceRoleClient } from "@/infra/supabase/client";
import { activeOperator } from "@/lib/active-operator";

const EventSchema = z.object({
  event: z.string().min(1).max(64),
  durationMs: z.number().int().min(0).max(600_000).optional(),
  // NOTE: role is intentionally NOT accepted from the client — it is derived
  // server-side from the active operator so telemetry rows can't be spoofed.
});

export async function POST(req: Request) {
  let parsed: z.infer<typeof EventSchema>;
  try {
    const raw = await req.json();
    parsed = EventSchema.parse(raw);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }

  const op = await activeOperator();
  if (!op) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  // Mirrors to console so the value also shows up in Vercel logs, which the
  // owner can pull without hitting the DB.
  console.log("telemetry", {
    event: parsed.event,
    durationMs: parsed.durationMs,
    role: op.role,
    userId: op.userId,
  });

  const c = serviceRoleClient();
  const { error } = await c.from("telemetry_events").insert({
    event: parsed.event,
    duration_ms: parsed.durationMs ?? null,
    role: op.role,
    performed_by: op.userId,
  });
  if (error) {
    // Don't fail the client over a telemetry write — log and move on.
    console.error("telemetry insert failed:", error.message);
  }

  return NextResponse.json({ ok: true });
}
