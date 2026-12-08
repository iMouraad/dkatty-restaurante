"use client";

import type { ReactNode } from "react";
import { X } from "@phosphor-icons/react";

/** Colores del panel: el del personal (madera oscura) o el de la carta del cliente (follaje) */
const TONES = {
  staff: { panel: "bg-panel text-white ring-raised", handle: "bg-line", close: "hover:bg-raised" },
  carta: { panel: "bg-fronda-alta font-carta text-luz ring-luz/10", handle: "bg-luz/20", close: "hover:bg-fronda" },
};

/** Panel oscuro que sube desde abajo (pedido, llamar al mesero). */
export function Sheet({
  open,
  onClose,
  title,
  children,
  tone = "staff",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  tone?: keyof typeof TONES;
}) {
  if (!open) return null;
  const t = TONES[tone];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] ring-1 ${t.panel}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className={`mx-auto mb-4 h-1.5 w-12 rounded-full ${t.handle}`} />
        <div className="mb-4 flex items-center justify-between">
          <h2 className={tone === "carta" ? "font-serif-carta text-2xl" : "heading-6"}>{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className={`focus-ring flex h-10 w-10 items-center justify-center rounded-full text-white/60 transition duration-300 ease-soft ${t.close} hover:text-white`}
            aria-label="Cerrar"
          >
            <X size={20} weight="bold" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
