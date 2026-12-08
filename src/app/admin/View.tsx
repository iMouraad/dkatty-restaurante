"use client";

import { useCallback, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useFlash, useLiveRefresh } from "@/lib/hooks";
import { money, PAYMENT_LABEL, startOfToday } from "@/lib/format";
import type { Order, PaymentMethod } from "@/lib/types";
import { Flash, Loading } from "@/components/ui";
import { LunchToday } from "@/components/LunchToday";
import { SalesChart } from "./SalesChart";

// Resumen del día y gráfico de ventas por fechas.
export default function AdminResumen() {
  const [paid, setPaid] = useState<Order[] | null>(null);
  const [open, setOpen] = useState<Order[]>([]);
  // Lo que salió de la caja hoy para pagar cosas (proveedor, compras, sueldos...)
  const [spent, setSpent] = useState<{ amount: number }[]>([]);
  const { flash, show } = useFlash();

  const load = useCallback(async () => {
    const [p, o, m] = await Promise.all([
      supabase
        .from("orders")
        .select("id, total, payment_method, paid_at, status, order_items(product_name, quantity, subtotal)")
        .gte("paid_at", startOfToday().toISOString())
        .neq("status", "cancelado"),
      supabase.from("orders").select("id, table_id, total").is("paid_at", null).neq("status", "cancelado"),
      supabase
        .from("cash_movements")
        .select("amount")
        .eq("kind", "retiro")
        .gte("created_at", startOfToday().toISOString()),
    ]);
    if (!p.error) setPaid(p.data as unknown as Order[]);
    if (!o.error) setOpen(o.data as unknown as Order[]);
    if (!m.error) setSpent(m.data as { amount: number }[]);
  }, []);

  useLiveRefresh(["orders", "cash_movements"], load, true, 60000);

  if (!paid) return <Loading />;

  const total = paid.reduce((s, o) => s + Number(o.total), 0);
  const openTotal = open.reduce((s, o) => s + Number(o.total), 0);
  const openTables = new Set(open.map((o) => o.table_id)).size;
  const gastos = spent.reduce((s, m) => s + Number(m.amount), 0);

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
      <Flash flash={flash} />
      <div>
        <h1 className="heading-5">Resumen</h1>
        <p className="body-6 mt-1 text-white/50 first-letter:uppercase">
          {new Date().toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" })}
        </p>
      </div>

      <LunchToday show={show} />

      <section aria-label="Hoy" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Vendido hoy" value={money(total)} strong />
        <Stat label="Pedidos cobrados" value={String(paid.length)} />
        <Stat label="Promedio por pedido" value={money(paid.length ? total / paid.length : 0)} />
        <Stat
          label="Por cobrar ahora"
          value={money(openTotal)}
          hint={`${openTables} ${openTables === 1 ? "mesa abierta" : "mesas abiertas"}`}
        />
        <Stat label="Gastos de hoy" value={money(gastos)} hint="Lo que se sacó de la caja para pagar" />
        <Stat
          label="Quedó hoy"
          value={money(total - gastos)}
          hint="Lo vendido menos los gastos"
        />
      </section>

      {/* En pantallas anchas el gráfico va a la izquierda y las dos listas a la derecha */}
      <div className="grid items-start gap-6 2xl:grid-cols-3">
        <div className="min-w-0 2xl:col-span-2">
          <SalesChart />
        </div>

        <div className="grid gap-6 lg:grid-cols-2 2xl:grid-cols-1">
          <section className="rounded-3xl bg-panel p-4 ring-1 ring-line lg:p-6">
            <h2 className="heading-6 mb-2">Hoy por forma de pago</h2>
            <ul className="divide-y divide-line">
              {byMethod.map(({ m, total: t }) => (
                <li key={m} className="body-6 flex justify-between py-3 text-white/70">
                  <span>{PAYMENT_LABEL[m]}</span>
                  <span className="body-5 tabular-nums text-white">{money(t)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-3xl bg-panel p-4 ring-1 ring-line lg:p-6">
            <h2 className="heading-6 mb-2">Lo más vendido hoy</h2>
            {top.length === 0 ? (
              <p className="body-6 py-3 text-white/50">Aún no hay ventas cobradas hoy.</p>
            ) : (
              <ul className="divide-y divide-line">
                {top.map(([name, v]) => (
                  <li key={name} className="body-6 flex items-center gap-3 py-3 text-white/70">
                    <span className="min-w-0 flex-1 truncate text-white">{name}</span>
                    <span className="tabular-nums">x{v.qty}</span>
                    <span className="body-5 w-20 text-right tabular-nums text-white">{money(v.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className={`rounded-3xl p-4 ring-1 lg:p-6 ${strong ? "bg-brand-500 ring-brand-500" : "bg-panel ring-line"}`}>
      <div className={`caption-2 ${strong ? "text-white" : "text-white/50"}`}>{label}</div>
      <div className="heading-5 mt-1 tabular-nums">{value}</div>
      {hint && <div className="caption-5 mt-1 text-white/50">{hint}</div>}
    </div>
  );
}
