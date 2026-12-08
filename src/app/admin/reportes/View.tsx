"use client";

import { useEffect, useState } from "react";
import { DownloadSimple } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabase";
import { clock, money, PAYMENT_LABEL } from "@/lib/format";
import type { DailyLunch, PaymentMethod } from "@/lib/types";
import { Empty, Loading } from "@/components/ui";
import { Segmented } from "@/app/caja/parts";

type Range = "1" | "7" | "30" | "90";

const RANGES: { value: Range; label: string }[] = [
  { value: "1", label: "Hoy" },
  { value: "7", label: "7 días" },
  { value: "30", label: "30 días" },
  { value: "90", label: "90 días" },
];

type Item = {
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  options_label: string | null;
  to_go: boolean;
};

type Row = {
  id: number;
  total: number;
  created_at: string;
  ready_at: string | null;
  paid_at: string | null;
  payment_method: string | null;
  waiter_id: string | null;
  source: string;
  cancelled_by: string | null;
  cancelled_at: string | null;
  dining_tables: { number: number } | null;
  order_items: Item[];
};

type ProductRow = { id: string; name: string; categories: { name: string; active: boolean } | null };

type Data = {
  since: Date;
  paid: Row[];
  cancelled: Row[];
  products: ProductRow[];
  names: Record<string, string>;
};

const COLUMNS =
  "id, total, created_at, ready_at, paid_at, payment_method, waiter_id, source, cancelled_by, cancelled_at, dining_tables(number), order_items(product_id, product_name, quantity, unit_price, subtotal, options_label, to_go)";

/** Supabase entrega de a 1000 filas; aquí se piden todas las páginas */
async function allOrders(build: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw error;
    const page = (data as Row[]) ?? [];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

const minutes = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 60000;

function median(list: number[]) {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const mins = (n: number) => `${Math.round(n)} min`;
const dateTime = (iso: string) =>
  `${new Date(iso).toLocaleDateString("es-EC", { day: "numeric", month: "short" })} · ${clock(iso)}`;
const payLabel = (m: string | null) => (m ? (PAYMENT_LABEL[m as PaymentMethod] ?? m) : "");

// Reportes del admin: meseros, platos, tiempos de cocina, anulados y descarga a Excel.
export default function AdminReportes() {
  const [range, setRange] = useState<Range>("30");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      since.setDate(since.getDate() - (Number(range) - 1));
      const iso = since.toISOString();
      try {
        const [paid, cancelled, products, profiles, lunch] = await Promise.all([
          allOrders((a, b) =>
            supabase
              .from("orders")
              .select(COLUMNS)
              .gte("paid_at", iso)
              .neq("status", "cancelado")
              .order("paid_at")
              .range(a, b),
          ),
          allOrders((a, b) =>
            supabase
              .from("orders")
              .select(COLUMNS)
              .eq("status", "cancelado")
              .gte("created_at", iso)
              .order("created_at", { ascending: false })
              .range(a, b),
          ),
          supabase.from("products").select("id, name, categories(name, active)").order("name"),
          supabase.from("profiles").select("id, full_name"),
          supabase.from("daily_lunch").select("*").maybeSingle<DailyLunch>(),
        ]);
        // El almuerzo del día cambia cada día: no se cuenta como plato "sin vender"
        const l = lunch.data;
        const daily = new Set([l?.full_product, l?.soup_product, l?.main_product].filter(Boolean));
        if (products.error) throw products.error;
        if (!alive) return;
        setFailed(false);
        setData({
          since,
          paid,
          cancelled,
          products: (products.data as unknown as ProductRow[]).filter((p) => !daily.has(p.id)),
          names: Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p.full_name])),
        });
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [range]);

  const who = (id: string | null) => (id ? (data?.names[id] ?? "Alguien del personal") : null);
  const takenBy = (o: Row) => who(o.waiter_id) ?? (o.source === "cliente" ? "El cliente por QR" : "Sin mesero");

  async function download() {
    if (!data) return;
    setBusy(true);
    try {
      const { default: writeExcelFile } = await import("write-excel-file/browser");
      const head = (labels: string[]) => labels.map((value) => ({ value, fontWeight: "bold" as const }));
      const amount = (n: number) => ({ value: Number(n), format: "#,##0.00" });

      const ventas = [
        head(["Fecha", "Hora", "Pedido", "Mesa", "Tomó el pedido", "Forma de pago", "Plato", "Detalle", "Cantidad", "Precio", "Subtotal"]),
        ...data.paid.flatMap((o) =>
          o.order_items.map((i) => [
            new Date(o.paid_at!).toLocaleDateString("es-EC"),
            clock(o.paid_at!),
            o.id,
            o.dining_tables?.number ?? null,
            takenBy(o),
            payLabel(o.payment_method),
            i.product_name,
            [i.options_label, i.to_go ? "Para llevar" : null].filter(Boolean).join(" · ") || null,
            i.quantity,
            amount(i.unit_price),
            amount(i.subtotal),
          ]),
        ),
      ];
      const anulados = [
        head(["Fecha", "Hora", "Pedido", "Mesa", "Tomó el pedido", "Lo anuló", "Platos", "Total"]),
        ...data.cancelled.map((o) => [
          new Date(o.created_at).toLocaleDateString("es-EC"),
          clock(o.created_at),
          o.id,
          o.dining_tables?.number ?? null,
          takenBy(o),
          who(o.cancelled_by) ?? "No se registró",
          o.order_items.map((i) => `${i.quantity} ${i.product_name}`).join(", "),
          amount(o.total),
        ]),
      ];
      const platos = [
        head(["Plato", "Cantidad", "Vendido"]),
        ...sold(data.paid).map((p) => [p.name, p.qty, amount(p.total)]),
      ];

      const from = data.since.toLocaleDateString("es-EC").replaceAll("/", "-");
      await writeExcelFile([
        { sheet: "Ventas", data: ventas, columns: [12, 8, 8, 6, 20, 14, 28, 24, 9, 10, 10].map((width) => ({ width })) },
        { sheet: "Platos", data: platos, columns: [32, 10, 12].map((width) => ({ width })) },
        { sheet: "Anulados", data: anulados, columns: [12, 8, 8, 6, 20, 20, 40, 10].map((width) => ({ width })) },
      ]).toFile(`dkatty-ventas-desde-${from}.xlsx`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="heading-5">Reportes</h1>
          <p className="body-6 mt-1 text-white/50">Meseros, platos, tiempos de cocina y pedidos anulados.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-80 max-w-full">
            <Segmented label="Periodo" value={range} onChange={setRange} options={RANGES} />
          </div>
          <button type="button" className="btn-primary" onClick={download} disabled={!data || busy}>
            <DownloadSimple size={16} weight="bold" aria-hidden />
            {busy ? "Preparando…" : "Descargar Excel"}
          </button>
        </div>
      </div>

      {failed ? (
        <p className="body-6 text-red-300">No se pudieron cargar los reportes. Revisa la conexión y vuelve a intentar.</p>
      ) : !data ? (
        <Loading />
      ) : (
        <Report data={data} takenBy={takenBy} who={who} />
      )}
    </div>
  );
}

/** Platos vendidos, del más pedido al menos pedido */
function sold(paid: Row[]) {
  const map = new Map<string, { name: string; id: string | null; qty: number; total: number }>();
  for (const o of paid)
    for (const i of o.order_items) {
      const key = i.product_id ?? i.product_name;
      const cur = map.get(key) ?? { name: i.product_name, id: i.product_id, qty: 0, total: 0 };
      cur.qty += i.quantity;
      cur.total += Number(i.subtotal);
      map.set(key, cur);
    }
  return [...map.values()].sort((a, b) => b.qty - a.qty || b.total - a.total);
}

function Report({
  data,
  takenBy,
  who,
}: {
  data: Data;
  takenBy: (o: Row) => string;
  who: (id: string | null) => string | null;
}) {
  const total = data.paid.reduce((s, o) => s + Number(o.total), 0);

  // Por mesero
  const byWaiter = new Map<string, { orders: number; total: number }>();
  for (const o of data.paid) {
    const k = takenBy(o);
    const cur = byWaiter.get(k) ?? { orders: 0, total: 0 };
    cur.orders += 1;
    cur.total += Number(o.total);
    byWaiter.set(k, cur);
  }
  const waiters = [...byWaiter.entries()].sort((a, b) => b[1].total - a[1].total);

  // Platos
  const dishes = sold(data.paid);
  const soldIds = new Set(dishes.map((d) => d.id));
  const unsold = data.products.filter((p) => p.categories?.active !== false && !soldIds.has(p.id));

  // Cocina: desde que entra el pedido hasta que cocina lo marca listo
  const timed = data.paid
    .filter((o) => o.ready_at)
    .map((o) => ({ hour: new Date(o.created_at).getHours(), m: minutes(o.created_at, o.ready_at!) }))
    .filter((t) => t.m >= 0 && t.m < 240);
  const byHour = new Map<number, number[]>();
  for (const t of timed) byHour.set(t.hour, [...(byHour.get(t.hour) ?? []), t.m]);
  const hours = [...byHour.entries()].sort((a, b) => a[0] - b[0]);
  const busiest = Math.max(1, ...hours.map(([, l]) => l.length));

  const cancelledTotal = data.cancelled.reduce((s, o) => s + Number(o.total), 0);

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
      <Card title="Ventas por mesero" hint={`${data.paid.length} pedidos cobrados · ${money(total)}`}>
        {waiters.length === 0 ? (
          <Quiet>No hay ventas cobradas en este periodo.</Quiet>
        ) : (
          <ul className="divide-y divide-line">
            {waiters.map(([name, v]) => (
              <li key={name} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="body-5 truncate">{name}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${(v.total / (waiters[0][1].total || 1)) * 100}%` }} />
                  </div>
                </div>
                <div className="w-24 text-right">
                  <p className="body-4 tabular-nums">{money(v.total)}</p>
                  <p className="caption-5 text-white/50 tabular-nums">
                    {v.orders} {v.orders === 1 ? "pedido" : "pedidos"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="Tiempo de cocina"
        hint="Desde que entra el pedido hasta que cocina lo marca listo"
      >
        {timed.length === 0 ? (
          <Quiet>Todavía no hay pedidos marcados como listos en este periodo.</Quiet>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <Mini label="Lo normal" value={mins(median(timed.map((t) => t.m)))} />
              <Mini label="El más rápido" value={mins(Math.min(...timed.map((t) => t.m)))} />
              <Mini label="El más lento" value={mins(Math.max(...timed.map((t) => t.m)))} />
            </div>
            <p className="caption-4 mt-5 text-white/50">Por hora del día</p>
            <ul className="mt-1 divide-y divide-line">
              {hours.map(([h, list]) => (
                <li key={h} className="flex items-center gap-3 py-2">
                  <span className="body-6 w-14 tabular-nums text-white/70">{`${h}:00`}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                    <div className="h-full rounded-full bg-amber-300/80" style={{ width: `${(list.length / busiest) * 100}%` }} />
                  </div>
                  <span className="caption-5 w-20 text-right tabular-nums text-white/50">
                    {list.length} {list.length === 1 ? "pedido" : "pedidos"}
                  </span>
                  <span className="body-5 w-14 text-right tabular-nums">{mins(median(list))}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card title="Lo más vendido" hint="Por cantidad de platos">
        {dishes.length === 0 ? (
          <Quiet>No hay platos vendidos en este periodo.</Quiet>
        ) : (
          <ul className="divide-y divide-line">
            {dishes.slice(0, 10).map((d, i) => (
              <li key={d.id ?? d.name} className="body-6 flex items-center gap-3 py-3 text-white/70">
                <span className="w-5 text-right tabular-nums text-white/40">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-white">{d.name}</span>
                <span className="tabular-nums">x{d.qty}</span>
                <span className="body-5 w-20 text-right tabular-nums text-white">{money(d.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="Platos que no se vendieron"
        hint={unsold.length ? "Candidatos para sacar de la carta, cambiar de precio o poner de almuerzo" : undefined}
      >
        {unsold.length === 0 ? (
          <Quiet>Todos los platos de la carta se vendieron al menos una vez.</Quiet>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {unsold.map((p) => (
              <li key={p.id} className="caption-2 rounded-full bg-raised px-3 py-1.5 text-white/80">
                {p.name}
                {p.categories && <span className="text-white/40"> · {p.categories.name}</span>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="xl:col-span-2">
        <Card
          title="Pedidos anulados"
          hint={
            data.cancelled.length
              ? `${data.cancelled.length} ${data.cancelled.length === 1 ? "pedido" : "pedidos"} · ${money(cancelledTotal)} que no se cobraron`
              : undefined
          }
        >
          {data.cancelled.length === 0 ? (
            <Empty>No se anuló ningún pedido en este periodo.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-white/50">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Cuándo</th>
                    <th className="py-2 pr-4 font-medium">Mesa</th>
                    <th className="py-2 pr-4 font-medium">Platos</th>
                    <th className="py-2 pr-4 font-medium">Tomó el pedido</th>
                    <th className="py-2 pr-4 font-medium">Lo anuló</th>
                    <th className="py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.cancelled.map((o) => (
                    <tr key={o.id} className="align-top">
                      <td className="py-3 pr-4 whitespace-nowrap tabular-nums text-white/70">
                        {dateTime(o.cancelled_at ?? o.created_at)}
                      </td>
                      <td className="py-3 pr-4 tabular-nums">{o.dining_tables?.number ?? "—"}</td>
                      <td className="py-3 pr-4 text-white/80">
                        {o.order_items.map((i) => `${i.quantity} ${i.product_name}`).join(", ")}
                      </td>
                      <td className="py-3 pr-4">{takenBy(o)}</td>
                      <td className="py-3 pr-4">
                        {who(o.cancelled_by) ?? <span className="text-white/40">No se registró</span>}
                      </td>
                      <td className="py-3 text-right tabular-nums">{money(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-panel p-4 ring-1 ring-line lg:p-6">
      <h2 className="heading-6">{title}</h2>
      {hint && <p className="caption-5 mt-1 text-white/50">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-raised p-3">
      <p className="caption-5 text-white/50">{label}</p>
      <p className="title-2 mt-1 tabular-nums">{value}</p>
    </div>
  );
}

function Quiet({ children }: { children: React.ReactNode }) {
  return <p className="body-6 py-3 text-white/50">{children}</p>;
}
