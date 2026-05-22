import Link from "next/link";
import { activeOperator } from "@/lib/active-operator";
import type { OperatorRole } from "@/lib/active-operator";

interface NavLink {
  href: string;
  label: string;
  roles: OperatorRole[];
}

const LINKS: NavLink[] = [
  { href: "/stock", label: "Stock", roles: ["owner", "lead", "staff"] },
  { href: "/expiring", label: "Expiring", roles: ["owner", "lead", "staff"] },
  { href: "/log/purchase", label: "Log Purchase", roles: ["owner", "lead", "staff"] },
  { href: "/log/prep", label: "Log Prep", roles: ["owner", "lead", "staff"] },
  { href: "/log/waste", label: "Log Waste", roles: ["owner", "lead", "staff"] },
  { href: "/recount/new", label: "Recount", roles: ["owner", "lead"] },
  { href: "/reorder", label: "Reorder", roles: ["owner", "lead"] },
  { href: "/reports/stock", label: "Reports", roles: ["owner"] },
  { href: "/admin/items", label: "Admin", roles: ["owner"] },
];

export async function Nav() {
  const op = await activeOperator();
  if (!op) return null;

  const visible = LINKS.filter((l) => l.roles.includes(op.role));

  return (
    <nav className="border-b bg-white">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4">
        <div className="flex flex-wrap gap-3 text-sm">
          {visible.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="px-2 py-1 rounded hover:bg-gray-100"
            >
              {l.label}
            </Link>
          ))}
        </div>
        <div className="ml-auto text-sm text-gray-600">
          <span className="font-medium text-gray-900">{op.name}</span>
          <span className="ml-2 px-2 py-0.5 bg-gray-100 rounded uppercase text-xs">
            {op.role}
          </span>
        </div>
      </div>
    </nav>
  );
}
