import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { CustomerView } from "./CustomerView";

export const metadata: Metadata = {
  title: "DKatty · Tu mesa",
  description: "Carta de DKatty con fotos, precios e ingredientes. Llama al mesero desde tu mesa.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#131209" };

export default function MesaPage() {
  return (
    <Suspense fallback={<main className="client-app flex-1 bg-night" />}>
      <CustomerView />
    </Suspense>
  );
}
