import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { CustomerView } from "./CustomerView";

export const metadata: Metadata = {
  title: "D’Katty · Tu mesa",
  description: "Carta de D’Katty con fotos, precios e ingredientes. Llama al mesero desde tu mesa.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#16261a" };

export default function MesaPage() {
  return (
    <Suspense fallback={<main className="client-app flex-1 bg-fronda" />}>
      <CustomerView />
    </Suspense>
  );
}
