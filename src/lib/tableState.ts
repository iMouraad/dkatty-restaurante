import type { Order, WaiterCall } from "./types";

export type TableState = "cuenta" | "atencion" | "listo" | "cocina" | "ocupada" | "pagada" | "libre";

/** Minutos que una mesa se muestra como "Pagada" después de cobrarla, para que la limpien. */
export const PAID_MINUTES = 15;

/**
 * Estado visual de una mesa, de mayor a menor prioridad.
 * `paidTables` son las mesas cobradas hace poco que ya no tienen pedidos abiertos.
 */
export function tableState(
  tableId: string,
  orders: Order[],
  calls: WaiterCall[],
  paidTables: Set<string> = new Set(),
): TableState {
  const tc = calls.filter((c) => c.table_id === tableId && c.status === "pendiente");
  const to = orders.filter((o) => o.table_id === tableId);
  if (tc.some((c) => c.type === "cuenta")) return "cuenta";
  if (tc.some((c) => c.type === "atencion")) return "atencion";
  if (to.some((o) => o.status === "listo")) return "listo";
  if (to.some((o) => o.status === "nuevo" || o.status === "preparando")) return "cocina";
  if (to.length > 0) return "ocupada";
  if (paidTables.has(tableId)) return "pagada";
  return "libre";
}

/**
 * Cada estado pinta la tarjeta entera de un color, para ver de lejos en qué va cada mesa:
 * naranja cocinando, azul comiendo, morado pagada, verde pedido listo y rojo cuando llaman.
 */
export const TABLE_STATE: Record<TableState, { label: string; card: string; text: string; number: string }> = {
  cuenta: { label: "Pide la cuenta", card: "bg-red-600 ring-2 ring-red-300", text: "text-white", number: "text-white" },
  atencion: { label: "Te llama", card: "bg-red-600 ring-2 ring-red-300", text: "text-white", number: "text-white" },
  listo: { label: "Pedido listo", card: "bg-emerald-500", text: "text-night/80", number: "text-night" },
  cocina: { label: "En cocina", card: "bg-orange-500", text: "text-white/90", number: "text-white" },
  ocupada: { label: "Comiendo", card: "bg-sky-600", text: "text-white/90", number: "text-white" },
  pagada: { label: "Pagada, por limpiar", card: "bg-violet-600", text: "text-white/90", number: "text-white" },
  libre: { label: "Libre", card: "bg-panel ring-1 ring-line", text: "text-white/40", number: "text-white/40" },
};
