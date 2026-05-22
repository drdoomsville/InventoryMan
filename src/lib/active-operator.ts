import { cookies } from "next/headers";

export type OperatorRole = "owner" | "lead" | "staff";

export interface ActiveOperator {
  userId: string;
  role: OperatorRole;
  name: string;
}

export async function activeOperator(): Promise<ActiveOperator | null> {
  const c = await cookies();
  const userId = c.get("active_operator_id")?.value;
  const role = c.get("active_operator_role")?.value as OperatorRole | undefined;
  const name = c.get("active_operator_name")?.value;
  if (!userId || !role) return null;
  return { userId, role, name: name ?? "Unknown" };
}

export async function requireOperator(allowed: OperatorRole[]): Promise<ActiveOperator> {
  const op = await activeOperator();
  if (!op || !allowed.includes(op.role)) throw new Error("Forbidden");
  return op;
}
