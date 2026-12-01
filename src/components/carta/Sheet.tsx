"use client";

import type { ReactNode } from "react";
import { X } from "@phosphor-icons/react";

/** Panel oscuro que sube desde abajo (pedido, llamar al mesero). */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-panel p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white ring-1 ring-raised"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="heading-6">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="focus-ring flex h-10 w-10 items-center justify-center rounded-full text-white/60 transition duration-300 ease-soft hover:bg-raised hover:text-white"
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
