"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStaff } from "@/lib/hooks";
import { StaffHeader } from "@/components/StaffHeader";
import { Loading } from "@/components/ui";

const TABS = [
  { href: "/admin", label: "Resumen de hoy" },
  { href: "/admin/productos", label: "Carta" },
  { href: "/admin/mesas", label: "Mesas y QR" },
  { href: "/admin/usuarios", label: "Usuarios" },
  { href: "/caja", label: "Caja" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const profile = useStaff(["admin"]);
  const pathname = usePathname();

  if (!profile) return <Loading />;

  return (
    <div className="flex flex-1 flex-col">
      <StaffHeader profile={profile} />
      <div className="border-b border-stone-200 bg-white print:hidden">
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4">
          {TABS.map((t) => {
            const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                className={`shrink-0 border-b-2 px-3 py-3 text-sm font-semibold ${
                  active ? "border-brand-500 text-brand-700" : "border-transparent text-stone-500 hover:text-stone-800"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
