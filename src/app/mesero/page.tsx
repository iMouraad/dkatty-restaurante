"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { CookingPot, HandWaving, Receipt } from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { useFlash, useLiveRefresh, useNow, useStaff } from "@/lib/hooks";
import { money, timeAgo } from "@/lib/format";
import { beep } from "@/lib/sound";
import { PAID_MINUTES, TABLE_STATE, tableState } from "@/lib/tableState";
import type { DiningTable, Order, WaiterCall } from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";
import { CallAlert } from "@/components/CallAlert";
import { Flash } from "@/components/ui";
import { StaffLoading } from "@/components/staff";

export default function MeseroPage() {
  const profile = useStaff(["mesero"]);
  const router = useRouter();
  const now = useNow();
  const { flash, show } = useFlash();
  const [tables, setTables] = useState<DiningTable[] | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [calls, setCalls] = useState<WaiterCall[]>([]);
  const [paidTables, setPaidTables] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - PAID_MINUTES * 60000).toISOString();
    const [t, o, c, p] = await Promise.all([
      supabase.from("dining_tables").select("*").eq("active", true).order("number"),
      supabase
        .from("orders")
        .select("id, table_id, status, total, round, created_at, ready_at, source")
        .is("paid_at", null)
        .neq("status", "cancelado")
        .order("id"),
      supabase.from("waiter_calls").select("*").eq("status", "pendiente").order("created_at"),
      supabase.from("orders").select("table_id").gte("paid_at", since).neq("status", "cancelado"),
    ]);
    if (t.error || o.error || c.error) return;
    if (!p.error) setPaidTables(new Set((p.data as { table_id: string }[]).map((x) => x.table_id)));
    const newOrders = o.data as unknown as Order[];
    const newCalls = c.data as WaiterCall[];

    // Sonido cuando llega un llamado nuevo o un pedido pasa a "listo"
    const keys = new Set([
      ...newCalls.map((x) => `call-${x.id}`),
      ...newOrders.filter((x) => x.status === "listo").map((x) => `ready-${x.id}`),
    ]);
    if (seen.current && [...keys].some((k) => !seen.current!.has(k))) beep(3, 988);
    seen.current = keys;

    setTables(t.data as DiningTable[]);
    setOrders(newOrders);
    setCalls(newCalls);
  }, []);

  useLiveRefresh(["orders", "waiter_calls", "dining_tables"], load, !!profile);

  /** Avisa al cliente que el mesero va en camino y abre esa mesa para tomar el pedido. */
  async function attend(call: WaiterCall) {
    setBusy(`call-${call.id}`);
    const { error } = await supabase.rpc("attend_call", { p_call_id: call.id });
    if (error) {
      setBusy(null);
      show(errorText(error), "error");
      return;
    }
    router.push(`/mesero/mesa/${call.table_id}?en-camino=1`);
  }

  async function deliver(o: Order) {
    setBusy(`order-${o.id}`);
    const { error } = await supabase.rpc("set_order_status", { p_order_id: o.id, p_status: "entregado" });
    setBusy(null);
    if (error) show(errorText(error), "error");
    else show(`Mesa ${tableNumber(o.table_id)}: ronda ${o.round} entregada`);
    void load();
  }

  const tableNumber = (id: string) => tables?.find((t) => t.id === id)?.number ?? "?";

  if (!profile) return <StaffLoading />;

  const ready = orders.filter((o) => o.status === "listo");
  const pending = calls.length + ready.length;

  return (
    <div className="staff-app flex min-h-dvh flex-1 flex-col text-white">
      <Flash flash={flash} />
      <StaffHeader profile={profile} withSound />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 pb-12 pt-4">
        <section aria-labelledby="avisos" className="space-y-3">
          <h1 id="avisos" className="flex items-center gap-2">
            <span className="title-3 text-white/70">Avisos</span>
            {pending > 0 && <span className="caption-3 rounded-full bg-red-600 px-2 py-0.5 tabular-nums">{pending}</span>}
          </h1>
          {pending === 0 ? (
            <p className="body-6 rounded-3xl border border-dashed border-line px-4 py-6 text-center text-white/40">
              Todo tranquilo. Aquí salen las mesas que te llaman y los pedidos listos.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {calls.map((c) => (
                <CallAlert
                  key={c.id}
                  call={c}
                  now={now}
                  tableNumber={tableNumber(c.table_id)}
                  busy={busy === `call-${c.id}`}
                  onAttend={() => attend(c)}
                />
              ))}
              {ready.map((o) => (
                <div key={o.id} className="animate-fade-up rounded-3xl bg-panel p-4 ring-2 ring-emerald-500">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                      <CookingPot size={22} weight="fill" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="title-1">Mesa {tableNumber(o.table_id)}: pedido listo</div>
                      <div className="caption-5 text-white/50">
                        Ronda {o.round} · terminó {timeAgo(o.ready_at ?? o.created_at, now)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Link
                      href={`/mesero/mesa/${o.table_id}`}
                      className="focus-ring button-md flex items-center justify-center rounded-lg px-3 py-3 text-white/70 ring-1 ring-line transition duration-300 ease-soft hover:bg-raised hover:text-white active:scale-[0.98]"
                    >
                      Ver mesa
                    </Link>
                    <button
                      type="button"
                      onClick={() => deliver(o)}
                      disabled={busy === `order-${o.id}`}
                      className="focus-ring button-md flex items-center justify-center rounded-lg bg-emerald-500 px-3 py-3 text-night transition duration-300 ease-soft hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60"
                    >
                      Ya lo entregué
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="mesas" className="space-y-3">
          <h2 id="mesas" className="title-3 text-white/70">
            Mesas
          </h2>
          {tables === null ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="aspect-square animate-pulse rounded-3xl bg-panel" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {tables.map((t) => {
                const st = tableState(t.id, orders, calls, paidTables);
                const s = TABLE_STATE[st];
                const total = orders.filter((o) => o.table_id === t.id).reduce((a, o) => a + Number(o.total), 0);
                const alert = st === "atencion" || st === "cuenta";
                return (
                  <Link
                    key={t.id}
                    href={`/mesero/mesa/${t.id}`}
                    className={`focus-ring flex aspect-square flex-col justify-between rounded-3xl p-4 transition duration-300 ease-soft hover:brightness-110 active:scale-[0.98] ${s.card} ${
                      alert ? "animate-shake" : ""
                    }`}
                  >
                    <span className={`caption-3 flex items-center gap-2 ${s.text}`}>
                      {st === "atencion" ? (
                        <HandWaving size={14} weight="fill" className="animate-wave" aria-hidden />
                      ) : st === "cuenta" ? (
                        <Receipt size={14} weight="fill" className="animate-wave" aria-hidden />
                      ) : null}
                      {s.label}
                    </span>
                    <span className={`heading-1 tabular-nums ${s.number}`}>{t.number}</span>
                    <span className={`caption-2 tabular-nums ${s.text}`}>{total > 0 ? money(total) : "Mesa"}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
