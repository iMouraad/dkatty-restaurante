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
    <div className="space-y-8">
      <div>
        <h1 className="heading-5 text-stone-900">Resumen de hoy</h1>
        <p className="body-6 mt-1 text-stone-500">
          {new Date().toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" })} · solo cuentas ya cobradas
        </p>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        <Stat label="Ventas cobradas" value={money(total)} />
        <Stat label="Pedidos cobrados" value={String(paid.length)} />
        <Stat label="Promedio por pedido" value={money(paid.length ? total / paid.length : 0)} />
        <Stat label="Por cobrar ahora" value={money(openTotal)} hint={`${openTables} ${openTables === 1 ? "mesa abierta" : "mesas abiertas"}`} />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="title-3 mb-2 text-stone-900">Por forma de pago</h2>
          <ul className="divide-y divide-stone-200">
            {byMethod.map(({ m, total: t }) => (
              <li key={m} className="body-6 flex justify-between py-3 text-stone-600">
                <span>{PAYMENT_LABEL[m]}</span>
                <span className="body-5 tabular-nums text-stone-900">{money(t)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="title-3 mb-2 text-stone-900">Lo más vendido hoy</h2>
          {top.length === 0 ? (
            <p className="body-6 py-3 text-stone-500">Aún no hay ventas cobradas hoy.</p>
          ) : (
            <ul className="divide-y divide-stone-200">
              {top.map(([name, v]) => (
                <li key={name} className="body-6 flex items-center gap-3 py-3 text-stone-600">
                  <span className="min-w-0 flex-1 truncate text-stone-900">{name}</span>
                  <span className="tabular-nums">x{v.qty}</span>
                  <span className="body-5 w-20 text-right tabular-nums text-stone-900">{money(v.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <div className="caption-2 text-stone-500">{label}</div>
      <div className="heading-5 mt-1 tabular-nums text-stone-900">{value}</div>
      {hint && <div className="caption-5 mt-1 text-stone-400">{hint}</div>}
    </div>
  );
}
