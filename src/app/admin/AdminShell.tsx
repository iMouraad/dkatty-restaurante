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
      <nav className="mx-auto w-full max-w-7xl print:hidden" aria-label="Secciones">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2">
          {TABS.map((t) => {
            const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`button-sm shrink-0 rounded-full px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                  active ? "bg-stone-900 text-white" : "text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
