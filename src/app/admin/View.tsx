"use client";

import { useCallback, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLiveRefresh } from "@/lib/hooks";
import { money, PAYMENT_LABEL, startOfToday } from "@/lib/format";
import type { Order, PaymentMethod } from "@/lib/types";
import { Loading } from "@/components/ui";

// Resumen simple del día. El dashboard completo (semanal, mensual, gráficos) es la fase 2.
export default function AdminResumen() {
  const [paid, setPaid] = useState<Order[] | null>(null);
  const [open, setOpen] = useState<Order[]>([]);

  const load = useCallback(async () => {
    const [p, o] = await Promise.all([
      supabase
        .from("orders")
        .select("id, total, payment_method, paid_at, status, order_items(product_name, quantity, subtotal)")
        .gte("paid_at", startOfToday().toISOString())
        .neq("status", "cancelado"),
      supabase.from("orders").select("id, table_id, total").is("paid_at", null).neq("status", "cancelado"),
    ]);
    if (!p.error) setPaid(p.data as unknown as Order[]);
    if (!o.error) setOpen(o.data as unknown as Order[]);
  }, []);

  useLiveRefresh(["orders"], load, true, 60000);

  if (!paid) return <Loading />;

  const total = paid.reduce((s, o) => s + Number(o.total), 0);
  const openTotal = open.reduce((s, o) => s + Number(o.total), 0);
  const openTables = new Set(open.map((o) => o.table_id)).size;

  const byMethod = (Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((m) => ({
    m,
    total: paid.filter((o) => o.payment_method === m).reduce((s, o) => s + Number(o.total), 0),
  }));

  const productMap = new Map<string, { qty: number; total: number }>();
  for (const o of paid)
    for (const i of o.order_items ?? []) {
      const cur = productMap.get(i.product_name) ?? { qty: 0, total: 0 };
      cur.qty += i.quantity;
      cur.total += Number(i.subtotal);
      productMap.set(i.product_name, cur);
    }
  const top = [...productMap.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black">Resumen de hoy</h1>
        <p className="text-stone-500">
          {new Date().toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" })} · solo cuentas ya cobradas
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Ventas cobradas" value={money(total)} strong />
        <Stat label="Pedidos cobrados" value={String(paid.length)} />
        <Stat label="Promedio por pedido" value={money(paid.length ? total / paid.length : 0)} />
        <Stat label="Por cobrar ahora" value={money(openTotal)} hint={`${openTables} mesa(s) abiertas`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-bold">Por forma de pago</h2>
          <ul className="space-y-2">
            {byMethod.map(({ m, total: t }) => (
              <li key={m} className="flex justify-between">
                <span>{PAYMENT_LABEL[m]}</span>
                <span className="font-semibold">{money(t)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-bold">Lo más vendido hoy</h2>
          {top.length === 0 ? (
            <p className="text-stone-500">Aún no hay ventas cobradas hoy.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-stone-500">
                <tr>
                  <th className="pb-2 font-medium">Producto</th>
                  <th className="pb-2 text-right font-medium">Cant.</th>
                  <th className="pb-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {top.map(([name, v]) => (
                  <tr key={name}>
                    <td className="py-1.5">{name}</td>
                    <td className="py-1.5 text-right tabular-nums">{v.qty}</td>
                    <td className="py-1.5 text-right tabular-nums">{money(v.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
      <p className="text-sm text-stone-500">Los reportes semanales y mensuales con gráficos llegan en la fase 2.</p>
    </div>
  );
}

function Stat({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className={`card p-5 ${strong ? "bg-brand-500 text-white ring-brand-600" : ""}`}>
      <div className={`text-sm ${strong ? "text-white/80" : "text-stone-500"}`}>{label}</div>
      <div className="mt-1 text-3xl font-black tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-sm text-stone-500">{hint}</div>}
    </div>
  );
}
