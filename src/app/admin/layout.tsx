import { AdminShell } from "./AdminShell";

// El panel solo se muestra después de confirmar que el usuario es admin,
// así que no aplica la validación de "navegación instantánea" de Next.js.
export const instant = false;

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
