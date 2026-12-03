import type { Metadata } from "next";

// El ingreso del personal no debe aparecer en buscadores.
export const metadata: Metadata = { title: "Ingreso del personal · D’Katty", robots: { index: false, follow: false } };

export default function LoginLayout({ children }: LayoutProps<"/login">) {
  return children;
}
