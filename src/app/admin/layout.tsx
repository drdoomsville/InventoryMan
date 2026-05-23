import Link from "next/link";

const SECTIONS = [
  { href: "/admin/items", label: "Items" },
  { href: "/admin/recipes", label: "Recipes" },
  { href: "/admin/suppliers", label: "Suppliers" },
  { href: "/admin/users", label: "Users" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="max-w-5xl mx-auto px-4 pt-3">
        <div className="flex gap-2 text-sm">
          {SECTIONS.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="px-2 py-1 rounded hover:bg-gray-100"
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}
