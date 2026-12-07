"use client";

import { ArrowCounterClockwise, Bag, Check, CookingPot, Note, Prohibit } from "@phosphor-icons/react";
import { useCallback, useRef, useState } from "react";
import { errorText, supabase } from "@/lib/supabase";
import { useFlash, useLiveRefresh, useNow, useStaff } from "@/lib/hooks";
import { clock, minutesSince } from "@/lib/format";
import { beep } from "@/lib/sound";
import { lunchOpen, useOptions, type OptionsData } from "@/lib/options";
import type { Order, OrderItem, OrderStatus } from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";
import { ProductPhoto } from "@/components/ProductPhoto";
import { Flash } from "@/components/ui";
import { Sheet } from "@/components/carta/Sheet";
import { StaffLoading } from "@/components/staff";

/** A partir de estos minutos el tiempo se pinta en ámbar y luego en rojo */
const WARN_MINUTES = 10;
const LATE_MINUTES = 20;

const COLUMNS: { status: OrderStatus; title: string; empty: string }[] = [
  { status: "nuevo", title: "Nuevos", empty: "No hay pedidos nuevos" },
  { status: "preparando", title: "Preparando", empty: "Nada en preparación" },
  { status: "listo", title: "Listos", empty: "Nada esperando al mesero" },
];

/** Solo el reloj y el borde cambian de color: el resto de la comanda queda tranquilo */
function urgency(o: Order, mins: number) {
  if (o.status === "listo") return { time: "bg-emerald-500/15 text-emerald-200", ring: "ring-line" };
  if (mins >= LATE_MINUTES) return { time: "bg-red-500 text-white", ring: "ring-red-500/70" };
  if (mins >= WARN_MINUTES) return { time: "bg-amber-400 text-night", ring: "ring-amber-400/50" };
  return { time: "bg-white/10 text-white/80", ring: "ring-line" };
}

const photoOf = (i: OrderItem) => ({ name: i.product_name, image_url: i.products?.image_url ?? null });

export default function CocinaPage() {
  const profile = useStaff(["cocina"]);
  const now = useNow(20000);
  const { flash, show } = useFlash();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [col, setCol] = useState<OrderStatus>("nuevo");
  const seen = useRef<Set<number> | null>(null);
  const picked = useRef(false);
  const { data: options, reload: reloadOptions } = useOptions(!!profile);
  const [soldOutOpen, setSoldOutOpen] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*, products(image_url)), dining_tables(number)")
      .in("status", ["nuevo", "preparando", "listo"])
      .order("created_at");
    if (error) return;
    const list = data as Order[];
    const ids = new Set(list.filter((o) => o.status === "nuevo").map((o) => o.id));
    if (seen.current && [...ids].some((i) => !seen.current!.has(i))) beep(2, 660);
    seen.current = new Set([...(seen.current ?? []), ...ids]);
    // Al abrir, muestra la primera pestaña que tenga pedidos
    if (!picked.current) {
      picked.current = true;
      const first = COLUMNS.find((c) => list.some((o) => o.status === c.status));
      if (first) setCol(first.status);
    }
    setOrders(list);
  }, []);

  useLiveRefresh(["orders", "order_items"], load, !!profile, 20000);

  async function move(o: Order, status: OrderStatus) {
    setBusy(o.id);
    const { error } = await supabase.rpc("set_order_status", { p_order_id: o.id, p_status: status });
    setBusy(null);
    if (error) show(errorText(error), "error");
    else if (status === "listo") show(`Mesa ${o.dining_tables?.number ?? "?"} lista. Se avisó al mesero`);
    void load();
  }

  async function setAvailable(id: string, available: boolean, name: string) {
    const { error } = await supabase.rpc("set_option_available", { p_option_id: id, p_available: available });
    if (error) show(errorText(error), "error");
    else show(available ? `${name}: hay de nuevo` : `${name}: se acabó. Los meseros ya no la pueden pedir`);
    void reloadOptions();
  }

  if (!profile) return <StaffLoading />;

  // La sopa y el segundo del día solo cuentan si ya se publicó el almuerzo de hoy
  const liveGroups = options.groups.filter((g) => !g.daily || lunchOpen(options));
  const soldOut = options.options.filter((o) => !o.available && liveGroups.some((g) => g.id === o.group_id)).length;

  // Cuántos de cada plato hay que sacar en total, para cocinarlos juntos (separado por presa)
  const totals = new Map<string, { item: OrderItem; qty: number }>();
  for (const o of orders ?? [])
    if (o.status !== "listo")
      for (const i of o.order_items ?? []) {
        const k = `${i.product_name}|${i.options_label ?? ""}`;
        const t = totals.get(k);
        totals.set(k, { item: t?.item ?? i, qty: (t?.qty ?? 0) + i.quantity });
      }
  const totalList = [...totals.values()].sort((a, b) => b.qty - a.qty);

  return (
    <div className="staff-app flex min-h-dvh flex-1 flex-col text-white">
      <Flash flash={flash} />
      <StaffHeader profile={profile} withSound dark />

      <div className="mx-auto w-full max-w-7xl space-y-4 px-4 pt-2">
        {/* En el celular se ve una columna a la vez; en pantallas grandes, las tres */}
        <div className="flex rounded-full bg-panel p-1 md:hidden" role="tablist" aria-label="Estado de los pedidos">
          {COLUMNS.map((c) => {
            const n = orders?.filter((o) => o.status === c.status).length ?? 0;
            const active = col === c.status;
            return (
              <button
                key={c.status}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCol(c.status)}
                className={`focus-ring button-sm flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                  active ? "bg-white text-night" : "text-white/60 hover:text-white"
                }`}
              >
                {c.title}
                {n > 0 && (
                  <span className={`caption-3 rounded-full px-2 tabular-nums ${active ? "bg-night text-white" : "bg-white/10"}`}>{n}</span>
                )}
              </button>
            );
          })}
        </div>

        {liveGroups.length > 0 && (
          <button
            type="button"
            onClick={() => setSoldOutOpen(true)}
            className="focus-ring button-sm flex min-h-11 items-center gap-2 rounded-full bg-panel px-4 py-2 ring-1 ring-line transition duration-300 ease-soft hover:bg-raised active:scale-[0.98]"
          >
            <Prohibit size={18} weight="bold" aria-hidden />
            Presas y extras que se acabaron
            {soldOut > 0 && <span className="caption-3 rounded-full bg-red-500 px-2 tabular-nums text-white">{soldOut}</span>}
          </button>
        )}

        {totalList.length > 0 && (
          <section aria-labelledby="por-sacar">
            <h2 id="por-sacar" className="caption-4 mb-2 text-white/50">
              Por sacar en total
            </h2>
            <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              {totalList.map(({ item, qty }) => (
                <li
                  key={`${item.product_name}|${item.options_label ?? ""}`}
                  className="flex shrink-0 items-center gap-2 rounded-full bg-panel py-1 pl-1 pr-3"
                >
                  <ProductPhoto product={photoOf(item)} tone="dark" className="h-8 w-8 rounded-full" iconSize="text-base" />
                  <span className="body-5">
                    {item.product_name}
                    {item.options_label && <span className="text-cream"> · {item.options_label}</span>}
                  </span>
                  <span className="body-4 tabular-nums text-brand-500">{qty}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {orders === null ? (
        <div className="mx-auto grid w-full max-w-7xl flex-1 items-start gap-4 p-4 md:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-3xl bg-panel" />
          ))}
        </div>
      ) : (
        <main className="mx-auto grid w-full max-w-7xl flex-1 items-start gap-6 p-4 pb-12 md:grid-cols-3">
          {COLUMNS.map((c) => {
            const list = orders.filter((o) => o.status === c.status);
            return (
              <section key={c.status} className={`min-w-0 flex-col ${col === c.status ? "flex" : "hidden"} md:flex`} aria-label={c.title}>
                <h2 className="title-3 mb-3 hidden items-center gap-2 text-white/70 md:flex">
                  {c.title}
                  <span className="caption-3 rounded-full bg-white/10 px-2 tabular-nums">{list.length}</span>
                </h2>
                <div className="space-y-3">
                  {list.length === 0 && (
                    <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-line py-12 text-white/60">
                      <CookingPot size={28} weight="light" aria-hidden />
                      <p className="body-6">{c.empty}</p>
                    </div>
                  )}
                  {list.map((o) => (
                    <Ticket key={o.id} order={o} now={now} busy={busy === o.id} onMove={(s) => move(o, s)} />
                  ))}
                </div>
              </section>
            );
          })}
        </main>
      )}

      <Sheet open={soldOutOpen} onClose={() => setSoldOutOpen(false)} title="¿Qué se acabó?">
        <SoldOutList options={options} onSet={setAvailable} />
      </Sheet>
    </div>
  );
}

/** Lista de presas y extras para marcar con un toque lo que se acabó */
function SoldOutList({ options, onSet }: { options: OptionsData; onSet: (id: string, available: boolean, name: string) => void }) {
  return (
    <div className="space-y-6">
      <p className="body-6 text-white/60">Lo que marques aquí deja de salir en el celular de los meseros al momento.</p>
      {options.groups.filter((g) => !g.daily || lunchOpen(options)).map((g) => (
        <section key={g.id}>
          <h3 className="title-3 mb-2">{g.name}</h3>
          <ul className="grid grid-cols-2 gap-2">
            {options.options
              .filter((o) => o.group_id === g.id)
              .map((o) => (
                <li key={o.id}>
                  <button
                    type="button"
                    aria-pressed={!o.available}
                    onClick={() => onSet(o.id, !o.available, o.name)}
                    className={`focus-ring flex min-h-14 w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left ring-1 transition duration-300 ease-soft active:scale-[0.98] ${
                      o.available ? "bg-raised ring-line hover:bg-line" : "bg-red-500/15 text-red-200 ring-red-500/40"
                    }`}
                  >
                    <span className={`body-2 ${o.available ? "" : "line-through"}`}>{o.name}</span>
                    <span className="caption-3 shrink-0">{o.available ? "Hay" : "Se acabó"}</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Comanda: mesa y tiempo arriba, cada plato con su foto y una sola acción abajo. */
function Ticket({ order: o, now, busy, onMove }: { order: Order; now: number; busy: boolean; onMove: (s: OrderStatus) => void }) {
  const mins = minutesSince(o.created_at, now);
  const u = urgency(o, mins);
  // Lo de comer aquí primero, lo de llevar al final
  const items = [...(o.order_items ?? [])].sort((a, b) => Number(a.to_go) - Number(b.to_go));

  return (
    <article className={`animate-fade-up rounded-3xl bg-panel p-4 ring-1 transition duration-300 ease-soft ${u.ring}`}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 className="heading-5 tabular-nums">Mesa {o.dining_tables?.number ?? "?"}</h3>
          <p className="caption-5 text-white/50 tabular-nums">
            Ronda {o.round} · llegó {clock(o.created_at)}
          </p>
        </div>
        <span className={`title-4 rounded-full px-3 py-1 tabular-nums ${u.time}`}>{o.status === "listo" ? "Listo" : `${mins} min`}</span>
      </header>

      <ul className="mt-4 space-y-3">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3">
            <ProductPhoto product={photoOf(i)} tone="dark" className="h-14 w-14 shrink-0 rounded-lg" iconSize="text-2xl" />
            <div className="min-w-0 flex-1">
              <p className="title-2">{i.product_name}</p>
              {i.options_label && <p className="body-1 text-cream">{i.options_label}</p>}
              {i.to_go && (
                <p className="caption-4 mt-1 flex items-center gap-1 text-sky-300">
                  <Bag size={12} weight="bold" aria-hidden /> Para llevar
                </p>
              )}
              {i.notes && <p className="caption-5 mt-1 text-amber-200">{i.notes}</p>}
            </div>
            <span className="heading-5 shrink-0 tabular-nums" aria-label={`${i.quantity} unidades`}>
              <span className="body-6 text-white/60">x</span>
              {i.quantity}
            </span>
          </li>
        ))}
      </ul>

      {o.notes && (
        <p className="body-6 mt-4 flex items-start gap-2 text-amber-200">
          <Note size={16} weight="bold" className="mt-0.5 shrink-0" aria-hidden /> {o.notes}
        </p>
      )}

      <div className="mt-4">
        {o.status === "nuevo" && (
          <Action busy={busy} onClick={() => onMove("preparando")} className="bg-white text-night hover:bg-white/90">
            Empezar a preparar
          </Action>
        )}
        {o.status === "preparando" && (
          <Action busy={busy} onClick={() => onMove("listo")} className="bg-emerald-500 text-night hover:bg-emerald-400">
            <Check size={18} weight="bold" aria-hidden /> Está listo
          </Action>
        )}
        {o.status === "listo" && (
          <div className="flex items-center justify-between gap-2">
            <span className="body-6 text-white/50">Esperando al mesero</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => onMove("preparando")}
              className="focus-ring button-sm flex items-center gap-1 rounded-full px-3 py-2 text-white/60 transition duration-300 ease-soft hover:bg-raised hover:text-white active:scale-[0.98] disabled:opacity-60"
            >
              <ArrowCounterClockwise size={14} weight="bold" aria-hidden /> Regresar
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function Action({ busy, onClick, className, children }: { busy: boolean; onClick: () => void; className: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={`focus-ring button-md flex w-full items-center justify-center gap-2 rounded-lg px-3 py-3 transition duration-300 ease-soft active:scale-[0.98] disabled:opacity-60 ${className}`}
    >
      {busy ? "Guardando…" : children}
    </button>
  );
}
