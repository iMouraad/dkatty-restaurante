"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function Flash({ flash }: { flash: { text: string; kind: "ok" | "error" } | null }) {
  if (!flash) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4" role="status">
      <div
        className={`max-w-md rounded-xl px-4 py-3 text-center font-semibold text-white shadow-lg ${
          flash.kind === "ok" ? "bg-emerald-600" : "bg-red-600"
        }`}
      >
        {flash.text}
      </div>
    </div>
  );
}

export function Loading({ text = "Cargando…" }: { text?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center p-10 text-white/50">
      <span className="mr-3 inline-block h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand-500" />
      {text}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  // La tecla Escape cierra la ventana, como en cualquier programa
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-deep p-5 text-white ring-1 ring-line sm:max-w-lg sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 text-2xl leading-none text-white/50 hover:bg-raised" aria-label="Cerrar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-white/50">{children}</div>;
}
