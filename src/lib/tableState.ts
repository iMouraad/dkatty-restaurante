import type { Order, WaiterCall } from "./types";

export type TableState = "cuenta" | "atencion" | "listo" | "cocina" | "ocupada" | "libre";

/** Estado visual de una mesa, de mayor a menor prioridad. */
export function tableState(tableId: string, orders: Order[], calls: WaiterCall[]): TableState {
  const tc = calls.filter((c) => c.table_id === tableId && c.status === "pendiente");
  const to = orders.filter((o) => o.table_id === tableId);
  if (tc.some((c) => c.type === "cuenta")) return "cuenta";
  if (tc.some((c) => c.type === "atencion")) return "atencion";
  if (to.some((o) => o.status === "listo")) return "listo";
  if (to.some((o) => o.status === "nuevo" || o.status === "preparando")) return "cocina";
  if (to.length > 0) return "ocupada";
  return "libre";
}

/**
 * Estilo de cada estado sobre el fondo oscuro del mesero. Las tarjetas son neutras:
 * solo un punto de color, y un borde de color cuando la mesa necesita al mesero.
 */
export const TABLE_STATE: Record<TableState, { label: string; card: string; dot: string; text: string }> = {
  cuenta: { label: "Pide la cuenta", card: "bg-panel ring-2 ring-red-500", dot: "bg-red-500", text: "text-red-300" },
  atencion: { label: "Te llama", card: "bg-panel ring-2 ring-red-500", dot: "bg-red-500", text: "text-red-300" },
  listo: { label: "Pedido listo", card: "bg-panel ring-2 ring-emerald-500", dot: "bg-emerald-500", text: "text-emerald-300" },
  cocina: { label: "En cocina", card: "bg-panel ring-1 ring-line", dot: "bg-orange-500", text: "text-white/70" },
  ocupada: { label: "Comiendo", card: "bg-panel ring-1 ring-line", dot: "bg-sky-500", text: "text-white/70" },
  libre: { label: "Libre", card: "bg-panel/50 ring-1 ring-line", dot: "bg-white/20", text: "text-white/40" },
};
