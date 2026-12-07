"use client";

import { useCallback, useState } from "react";
import { CaretRight, Receipt } from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { useFlash, useLiveRefresh, useStaff } from "@/lib/hooks";
import type {
  CashMovement,
  CashSession,
  DiningTable,
  Order,
  Payment,
  WaiterCall,
} from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";
import { LunchToday } from "@/components/LunchToday";
import { Flash } from "@/components/ui";
import { StaffLoading } from "@/components/staff";
import { CobroSheet } from "./CobroSheet";
import { Cierre, MovementSheet, Movimientos, totalsOf } from "./Panels";
import {
  MoneyInput,
  parseMoney,
  PrimaryButton,
  Segmented,
  toCents,
  usd,
} from "./parts";

type Data = {
  session: CashSession | null;
  last: CashSession | null;
  tables: DiningTable[];
  orders: Order[];
  openPayments: Payment[];
  billCalls: WaiterCall[];
  sessionPayments: Payment[];
  movements: CashMovement[];
  people: Record<string, string>;
};

type Tab = "cobrar" | "movimientos" | "cierre";

export default function CajaPage() {
  const profile = useStaff(["caja", "admin"]);
  const { flash, show } = useFlash();
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>("cobrar");
  const [charging, setCharging] = useState<string | null>(null);
  const [moving, setMoving] = useState<"retiro" | "ingreso" | null>(null);

  const load = useCallback(async () => {
    const s = await supabase
      .from("cash_sessions")
      .select("*")
      .is("closed_at", null)
      .maybeSingle<CashSession>();
    if (s.error) return;
    const session = s.data;
    const none = Promise.resolve({ data: [] as never[], error: null });
    const [t, o, op, c, pe, last, sp, mv] = await Promise.all([
      supabase
        .from("dining_tables")
        .select("*")
        .eq("active", true)
        .order("number"),
      supabase
        .from("orders")
        .select("*, order_items(*)")
        .is("paid_at", null)
        .neq("status", "cancelado")
        .order("id"),
      supabase.from("payments").select("*").is("settled_at", null).order("id"),
      supabase
        .from("waiter_calls")
        .select("*")
        .eq("status", "pendiente")
        .eq("type", "cuenta"),
      supabase.from("profiles").select("id, full_name"),
      session
        ? Promise.resolve({ data: null, error: null })
        : supabase
            .from("cash_sessions")
            .select("*")
            .not("closed_at", "is", null)
            .order("closed_at", { ascending: false })
            .limit(1)
            .maybeSingle<CashSession>(),
      session
        ? supabase
            .from("payments")
            .select("*")
            .eq("session_id", session.id)
            .order("id")
        : none,
      session
        ? supabase
            .from("cash_movements")
            .select("*")
            .eq("session_id", session.id)
            .order("id")
        : none,
    ]);
    if (t.error || o.error || op.error) return;
    setData({
      session,
      last: (last.data as CashSession | null) ?? null,
      tables: t.data as DiningTable[],
      orders: o.data as Order[],
      openPayments: op.data as Payment[],
      billCalls: (c.data ?? []) as WaiterCall[],
      sessionPayments: (sp.data ?? []) as Payment[],
      movements: (mv.data ?? []) as CashMovement[],
      people: Object.fromEntries(
        ((pe.data ?? []) as { id: string; full_name: string }[]).map((p) => [
          p.id,
          p.full_name.split(" ")[0],
        ]),
      ),
    });
  }, []);

  useLiveRefresh(
    [
      "orders",
      "order_items",
      "payments",
      "cash_movements",
      "cash_sessions",
      "waiter_calls",
    ],
    load,
    !!profile,
    20000,
  );

  if (!profile || !data) return <StaffLoading />;

  return (
    <div className="staff-app flex min-h-dvh flex-1 flex-col text-white">
      <Flash flash={flash} />
      <StaffHeader profile={profile} dark />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-12 pt-2">
        <h1 className="sr-only">Caja</h1>
        {data.session ? (
          <OpenCaja
            data={data}
            session={data.session}
            tab={tab}
            setTab={setTab}
            charging={charging}
            setCharging={setCharging}
            moving={moving}
            setMoving={setMoving}
            load={load}
            show={show}
          />
        ) : (
          <OpenForm last={data.last} onOpened={load} show={show} />
        )}
      </main>
    </div>
  );
}

type Show = (text: string, kind?: "ok" | "error") => void;

function OpenCaja({
  data,
  session,
  tab,
  setTab,
  charging,
  setCharging,
  moving,
  setMoving,
  load,
  show,
}: {
  data: Data;
  session: CashSession;
  tab: Tab;
  setTab: (t: Tab) => void;
  charging: string | null;
  setCharging: (id: string | null) => void;
  moving: "retiro" | "ingreso" | null;
  setMoving: (k: "retiro" | "ingreso" | null) => void;
  load: () => void;
  show: Show;
}) {
  const totals = totalsOf(session, data.sessionPayments, data.movements);
  const accounts = data.tables
    .map((t) => {
      const orders = data.orders.filter((o) => o.table_id === t.id);
      const payments = data.openPayments.filter((p) => p.table_id === t.id);
      const total = orders.reduce((s, o) => s + toCents(o.total), 0);
      const paid = payments.reduce((s, p) => s + toCents(p.amount), 0);
      return {
        table: t,
        orders,
        payments,
        total,
        paid,
        left: total - paid,
        asks: data.billCalls.some((c) => c.table_id === t.id),
      };
    })
    .filter((a) => a.total > 0)
    // Primero las que piden la cuenta
    .sort(
      (a, b) =>
        Number(b.asks) - Number(a.asks) || a.table.number - b.table.number,
    );
  // Al cobrar todo, la mesa sale de la lista, pero el panel sigue abierto para mostrar el vuelto
  const current = accounts.find((a) => a.table.id === charging);
  const chargingTable = data.tables.find((t) => t.id === charging);

  return (
    <div className="space-y-6">
      <div className="pt-2">
        <p className="caption-4 text-white/50">Efectivo en caja</p>
        <p className="heading-3 tabular-nums">{usd(totals.expected)}</p>
        <p className="caption-5 mt-1 tabular-nums text-white/60">
          Ventas {usd(totals.cash + totals.transfer)} · Transferencias{" "}
          {usd(totals.transfer)}
        </p>
      </div>

      <LunchToday show={show} />

      <Segmented
        label="Secciones de caja"
        value={tab}
        onChange={setTab}
        options={[
          {
            value: "cobrar",
            label: (
              <>
                Cobrar
                {accounts.length > 0 && (
                  <span
                    className={`caption-3 rounded-full px-2 tabular-nums ${tab === "cobrar" ? "bg-night text-white" : "bg-white/10"}`}
                  >
                    {accounts.length}
                  </span>
                )}
              </>
            ),
          },
          { value: "movimientos", label: "Movimientos" },
          { value: "cierre", label: "Cerrar caja" },
        ]}
      />

      {tab === "cobrar" &&
        (accounts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center text-white/60">
            <Receipt size={28} weight="light" aria-hidden />
            <p className="body-6">No hay mesas por cobrar.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {accounts.map((a) => (
              <li key={a.table.id}>
                <button
                  type="button"
                  onClick={() => setCharging(a.table.id)}
                  className="focus-ring flex w-full items-center gap-4 rounded-xl py-4 text-left transition duration-300 ease-soft hover:bg-panel active:scale-[0.99]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="title-1 block">Mesa {a.table.number}</span>
                    <span
                      className={`caption-5 block ${a.asks ? "text-brand-500" : "text-white/60"}`}
                    >
                      {a.asks
                        ? "Pide la cuenta"
                        : a.paid > 0
                          ? `Pagaron ${usd(a.paid)} de ${usd(a.total)}`
                          : `${a.orders.length} ${a.orders.length === 1 ? "ronda" : "rondas"}`}
                    </span>
                  </span>
                  <span className="title-1 tabular-nums">{usd(a.left)}</span>
                  <CaretRight size={16} className="text-white/30" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ))}

      {tab === "movimientos" && (
        <Movimientos
          session={session}
          payments={data.sessionPayments}
          movements={data.movements}
          tables={data.tables}
          people={data.people}
          onMove={setMoving}
        />
      )}

      {tab === "cierre" && (
        <Cierre
          totals={totals}
          openTables={accounts.length}
          show={show}
          onClosed={() => {
            setTab("cobrar");
            void load();
          }}
        />
      )}

      {chargingTable && (
        <CobroSheet
          key={chargingTable.id}
          table={chargingTable}
          orders={current?.orders ?? []}
          payments={current?.payments ?? []}
          people={data.people}
          onClose={() => setCharging(null)}
          onChanged={load}
          show={show}
        />
      )}
      {moving && (
        <MovementSheet
          kind={moving}
          onClose={() => setMoving(null)}
          onDone={load}
          show={show}
        />
      )}
    </div>
  );
}

/** Al empezar el día: con cuánto dinero suelto arranca la caja */
function OpenForm({
  last,
  onOpened,
  show,
}: {
  last: CashSession | null;
  onOpened: () => void;
  show: (t: string, k?: "ok" | "error") => void;
}) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const cents = parseMoney(amount);

  async function open() {
    setBusy(true);
    const { error } = await supabase.rpc("open_cash_session", {
      p_amount: (cents ?? 0) / 100,
    });
    setBusy(false);
    if (error) show(errorText(error), "error");
    else {
      show(`Caja abierta con ${usd(cents ?? 0)}`);
      onOpened();
    }
  }

  const lastDiff =
    last && last.counted_cash !== null && last.expected_cash !== null
      ? toCents(last.counted_cash) - toCents(last.expected_cash)
      : null;

  return (
    <div className="mx-auto max-w-md space-y-8 pt-8">
      <section>
        <h1 className="heading-4">Abrir caja</h1>
        <p className="body-6 mt-1 text-white/60">
          Cuenta el dinero suelto con el que empiezas el día. Con eso el sistema
          sabe cuánto debería haber al cerrar.
        </p>
        <div className="mt-6">
          <MoneyInput
            label="Caja inicial"
            value={amount}
            onChange={setAmount}
            big
          />
        </div>
        <div className="mt-3 flex gap-2">
          {[2000, 5000, 10000].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setAmount((c / 100).toFixed(2))}
              className="focus-ring button-sm rounded-full bg-raised px-3 py-2 tabular-nums ring-1 ring-line transition duration-300 ease-soft hover:bg-line active:scale-[0.98]"
            >
              {usd(c)}
            </button>
          ))}
        </div>
        <div className="mt-6">
          <PrimaryButton
            onClick={open}
            disabled={cents === null || busy}
            tone="brand"
          >
            {busy ? "Abriendo…" : "Abrir caja"}
          </PrimaryButton>
        </div>
      </section>

      {last && lastDiff !== null && (
        <section
          className="border-t border-line pt-4"
          aria-label="Último cierre"
        >
          <p className="caption-4 text-white/50">
            Último cierre ·{" "}
            {new Date(last.closed_at!).toLocaleString("es-EC", {
              weekday: "long",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          <p className="body-5 mt-1 tabular-nums">
            Debía haber {usd(toCents(last.expected_cash))} y se contó{" "}
            {usd(toCents(last.counted_cash))}
          </p>
          <p
            className={`title-4 mt-1 ${lastDiff === 0 ? "text-emerald-300" : lastDiff > 0 ? "text-amber-200" : "text-red-300"}`}
          >
            {lastDiff === 0
              ? "Cuadró"
              : lastDiff > 0
                ? `Sobraron ${usd(lastDiff)}`
                : `Faltaron ${usd(-lastDiff)}`}
          </p>
        </section>
      )}
    </div>
  );
}
