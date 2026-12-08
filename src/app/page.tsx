import type { Metadata, Viewport } from "next";
import { CustomerHome } from "@/components/landing/CustomerHome";

export const metadata: Metadata = {
  title: "D’Katty · Carta",
  description: "Mira la carta de D’Katty con fotos, precios e ingredientes.",
  // Sin indexar hasta tener el dominio definitivo
  robots: { index: false, follow: false },
  openGraph: {
    title: "D’Katty · Carta",
    description: "Carta con fotos, precios e ingredientes.",
    type: "website",
    locale: "es_EC",
  },
};

export const viewport: Viewport = { themeColor: "#16261a" };

// Inicio para el cliente. El personal entra por /login.
export default function Home() {
  return <CustomerHome />;
}
