"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CashRegister, ChartLineUp, FileText, ForkKnife, QrCode, SignOut, Users } from "@phosphor-icons/react";
import { useStaff } from "@/lib/hooks";
import { supabase } from "@/lib/supabase";
import { Logo } from "@/components/Logo";
import { StaffLoading } from "@/components/staff";

const TABS = [
  { href: "/admin", label: "Resumen", icon: ChartLineUp },
  { href: "/admin/reportes", label: "Reportes", icon: FileText },
  { href: "/admin/cierres", label: "Cierres de caja", icon: CashRegister },
  { href: "/admin/productos", label: "Carta", icon: ForkKnife },
  { href: "/admin/mesas", label: "Mesas y QR", icon: QrCode },
  { href: "/admin/usuarios", label: "Usuarios", icon: Users },
];

/** Panel del administrador: barra lateral en computadora y pestañas arriba en el celular. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const profile = useStaff(["admin"]);
  const pathname = usePathname();

  if (!profile) return <StaffLoading />;

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  // Fondo liso (sin la foto del local): aquí solo se leen datos
  return (
    <div className="staff-app flex min-h-dvh flex-1 bg-night text-white">
      {/* Barra lateral (computadora) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-deep/90 p-4 ring-1 ring-line backdrop-blur-xl lg:flex print:hidden">
        <Link href="/admin" className="focus-ring mb-8 block rounded-lg px-2 pt-2">
          <Logo className="h-16 w-auto" />
        </Link>
        <nav aria-label="Secciones" className="flex flex-1 flex-col gap-1">
          {TABS.map((t) => {
            const active = isActive(t.href);
            const Icon = t.icon;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`focus-ring button-sm flex items-center gap-3 rounded-xl px-3 py-3 transition duration-300 ease-soft active:scale-[0.98] ${
                  active ? "bg-brand-500 text-white" : "text-white/60 hover:bg-raised hover:text-white"
                }`}
              >
                <Icon size={20} weight={active ? "fill" : "regular"} aria-hidden />
                {t.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line pt-4">
          <p className="title-4 truncate px-2">{profile.full_name}</p>
          <p className="caption-5 px-2 text-white/50">Administrador</p>
          <button
            type="button"
            onClick={() => void supabase.auth.signOut()}
            className="focus-ring button-sm mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-white/60 transition duration-300 ease-soft hover:bg-raised hover:text-white"
          >
            <SignOut size={20} aria-hidden />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Arriba (celular) */}
        <header className="sticky top-0 z-30 bg-night/85 backdrop-blur-xl lg:hidden print:hidden">
          <div className="flex items-center justify-between px-4 pt-3">
            <Logo className="h-10 w-auto" />
            <button
              type="button"
              onClick={() => void supabase.auth.signOut()}
              aria-label="Cerrar sesión"
              className="focus-ring flex h-10 w-10 items-center justify-center rounded-full bg-panel text-white/70 ring-1 ring-line transition duration-300 ease-soft hover:text-white"
            >
              <SignOut size={18} weight="bold" aria-hidden />
            </button>
          </div>
          <nav aria-label="Secciones" className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
            {TABS.map((t) => {
              const active = isActive(t.href);
              const Icon = t.icon;
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`focus-ring button-sm flex shrink-0 items-center gap-2 rounded-full px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                    active ? "bg-brand-500 text-white" : "bg-panel text-white/60 hover:text-white"
                  }`}
                >
                  <Icon size={16} weight={active ? "fill" : "regular"} aria-hidden />
                  {t.label}
                </Link>
              );
            })}
          </nav>
        </header>
        <main className="w-full flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
