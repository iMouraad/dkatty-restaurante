import type { OrderStatus, PaymentMethod, Role } from "./types";

export function money(n: number | string | null | undefined): string {
  return `$${Number(n ?? 0).toFixed(2)}`;
}

export function minutesSince(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

export function timeAgo(iso: string, now = Date.now()): string {
  const m = minutesSince(iso, now);
  if (m < 1) return "ahora";
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  return `hace ${h} h ${m % 60} min`;
}

export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" });
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  nuevo: "Recibido",
  preparando: "En preparación",
  listo: "Listo para entregar",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export const STATUS_STYLE: Record<OrderStatus, string> = {
  nuevo: "bg-sky-100 text-sky-800",
  preparando: "bg-amber-100 text-amber-800",
  listo: "bg-emerald-100 text-emerald-800",
  entregado: "bg-stone-200 text-stone-700",
  cancelado: "bg-red-100 text-red-700",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrador",
  mesero: "Mesero",
  cocina: "Cocina",
  caja: "Caja",
};

export function homeFor(role: Role): string {
  if (role === "admin") return "/admin";
  if (role === "mesero") return "/mesero";
  if (role === "caja") return "/caja";
  return "/cocina";
}

export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
