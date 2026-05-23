// Shared helpers for /reports/* pages.

const DAY_MS = 86_400_000;

export interface DateRange {
  from: string;
  to: string;
  fromIso: string;
  toIso: string;
}

export function resolveRange(
  raw: { from?: string; to?: string },
  daysBack = 30,
): DateRange {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const defaultFromMs = today.getTime() - daysBack * DAY_MS;

  const from = raw.from && /^\d{4}-\d{2}-\d{2}$/.test(raw.from)
    ? raw.from
    : new Date(defaultFromMs).toISOString().slice(0, 10);
  const to = raw.to && /^\d{4}-\d{2}-\d{2}$/.test(raw.to)
    ? raw.to
    : today.toISOString().slice(0, 10);

  return {
    from,
    to,
    fromIso: `${from}T00:00:00Z`,
    toIso: `${to}T23:59:59Z`,
  };
}

export function formatCents(cents: bigint): string {
  const major = Number(cents) / 100;
  return `$${major.toFixed(2)}`;
}
