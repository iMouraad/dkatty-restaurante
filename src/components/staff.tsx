"use client";

/** Pantalla de carga oscura del mesero y la cocina, con la forma de la página. */
export function StaffLoading() {
  return (
    <div className="staff-app flex min-h-dvh flex-1 flex-col bg-night px-4 pt-4" aria-busy="true" aria-label="Cargando">
      <div className="mb-6 h-12 w-40 animate-pulse rounded-xl bg-panel" />
      <div className="mb-3 h-24 animate-pulse rounded-3xl bg-panel" />
      <div className="grid grid-cols-2 gap-3">
        <div className="aspect-square animate-pulse rounded-3xl bg-panel" />
        <div className="aspect-square animate-pulse rounded-3xl bg-panel" />
      </div>
    </div>
  );
}
