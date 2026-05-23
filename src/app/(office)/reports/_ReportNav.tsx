import Link from "next/link";

const REPORTS = [
  { href: "/reports/stock", label: "Stock" },
  { href: "/reports/waste", label: "Waste" },
  { href: "/reports/cogs", label: "COGS" },
  { href: "/reports/variance", label: "Variance" },
] as const;

export function ReportNav({ active }: { active: string }) {
  return (
    <div className="flex gap-2 border-b mb-4 pb-2 text-sm">
      {REPORTS.map((r) => (
        <Link
          key={r.href}
          href={r.href}
          className={`px-2 py-1 rounded ${
            r.href === active
              ? "bg-blue-600 text-white"
              : "hover:bg-gray-100"
          }`}
        >
          {r.label}
        </Link>
      ))}
    </div>
  );
}
