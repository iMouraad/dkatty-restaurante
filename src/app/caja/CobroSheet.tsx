"use client";

import { useMemo, useState } from "react";
import { Bag, Bank, CheckCircle, Minus, Money, User } from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { clock } from "@/lib/format";
import type { DiningTable, Order, Payment } from "@/lib/types";
import { Sheet } from "@/components/carta/Sheet";
import {
  likelyBills,
  MoneyInput,
  parseMoney,
  PrimaryButton,
  Segmented,
  toCents,
  usd,
} from "./parts";

type Mode = "todo" | "platos";
type Method = "efectivo" | "transferencia";

/** Platos iguales de la cuenta agrupados, con lo que todavía falta cobrar de cada uno */
type Line = {
  key: string;
  name: string;
  toGo: boolean;
  unit: number;
  free: number;
  items: { id: number; free: number }[];
};

function buildLines(orders: Order[], payments: Payment[]): Line[] {
  const paid = new Map<number, number>();
  for (const p of payments)
    for (const x of p.items ?? [])
      paid.set(x.item_id, (paid.get(x.item_id) ?? 0) + x.quantity);
  const map = new Map<string, Line>();
  for (const o of orders)
    for (const i of o.order_items ?? []) {
      const unit = toCents(i.unit_price);
      // Un seco con pierna y otro con ala son líneas distintas
      const name = i.options_label ? `${i.product_name} · ${i.options_label}` : i.product_name;
      const key = `${name}|${unit}|${i.to_go}`;
      const free = i.quantity - (paid.get(i.id) ?? 0);
      const line = map.get(key) ?? {
        key,
        name,
        toGo: i.to_go,
        unit,
        free: 0,
        items: [],
      };
      line.free += Math.max(0, free);
      line.items.push({ id: i.id, free: Math.max(0, free) });
      map.set(key, line);
    }
  return [...map.values()];
}

export function CobroSheet({
  table,
  orders,
  payments,
  people,
  onClose,
  onChanged,
  show,
}: {
  table: DiningTable;
  orders: Order[];
  payments: Payment[];
  people: Record<string, string>;
  onClose: () => void;
  onChanged: () => void;
  show: (text: string, kind?: "ok" | "error") => void;
}) {
  const total = orders.reduce((s, o) => s + toCents(o.total), 0);
  const paid = payments.reduce((s, p) => s + toCents(p.amount), 0);
  const left = Math.max(0, total - paid);
  const lines = useMemo(() => buildLines(orders, payments), [orders, payments]);

  const [mode, setMode] = useState<Mode>("todo");
  const [person, setPerson] = useState(1);
  const [pick, setPick] = useState<Record<string, number>>({});
  const [method, setMethod] = useState<Method>("efectivo");
  const [received, setReceived] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ change: number | null } | null>(null);

  const picked = lines.reduce((s, l) => s + (pick[l.key] ?? 0) * l.unit, 0);
  const amount = mode === "todo" ? left : Math.min(picked, left);
  const got = parseMoney(received);
  const change = method === "efectivo" && got !== null ? got - amount : null;
  const canPay =
    amount > 0 &&
    !busy &&
    (method === "transferencia" || (got !== null && got >= amount));
  const pending = orders.filter((o) => o.status !== "entregado").length;

  async function pay() {
    setBusy(true);
    const items =
      mode === "platos"
        ? lines.flatMap((l) => {
            let want = pick[l.key] ?? 0;
            const out: { item_id: number; quantity: number }[] = [];
            for (const it of l.items) {
              if (want <= 0) break;
              const take = Math.min(want, it.free);
              if (take > 0) out.push({ item_id: it.id, quantity: take });
              want -= take;
            }
            return out;
          })
        : null;
    const { data, error } = await supabase.rpc("register_payment", {
      p_table_id: table.id,
      p_method: method,
      p_amount: amount / 100,
      p_received: method === "efectivo" && got !== null ? got / 100 : null,
      p_items: items,
    });
    setBusy(false);
    if (error) {
      show(errorText(error), "error");
      return;
    }
    const remaining = toCents(data as number);
    const thisChange =
      method === "efectivo" && got !== null ? got - amount : null;
    onChanged();
    if (remaining <= 0) {
      setDone({ change: thisChange });
      return;
    }
    show(
      `${mode === "platos" ? `Persona ${person} pagó` : "Pago registrado"}${thisChange ? `. Vuelto ${usd(thisChange)}` : ""}. Falta ${usd(remaining)}`,
    );
    setReceived("");
    setPick({});
    if (mode === "platos") setPerson((n) => n + 1);
  }

  async function voidPayment(p: Payment) {
    const { error } = await supabase.rpc("void_payment", {
      p_payment_id: p.id,
    });
    if (error) show(errorText(error), "error");
    else show(`Se anuló el pago de ${usd(toCents(p.amount))}`);
    onChanged();
  }

  if (done)
    return (
      <Sheet open onClose={onClose} title={`Mesa ${table.number}`}>
        <div className="py-4 text-center">
          <CheckCircle
            size={56}
            weight="fill"
            className="mx-auto text-emerald-400"
            aria-hidden
          />
          <p className="heading-5 mt-3">Mesa {table.number} cobrada</p>
          <p className="body-6 text-white/50">La mesa quedó libre.</p>
          {done.change !== null && done.change > 0 && (
            <div className="mt-8">
              <p className="caption-1 text-emerald-300">
                Vuelto para el cliente
              </p>
              <p className="heading-2 tabular-nums text-emerald-300">
                {usd(done.change)}
              </p>
            </div>
          )}
        </div>
        <PrimaryButton onClick={onClose}>Listo</PrimaryButton>
      </Sheet>
    );

  return (
    <Sheet
      open
      onClose={() => !busy && onClose()}
      title={`Cobrar Mesa ${table.number}`}
    >
      <div className="space-y-6">
        {/* Resumen de la cuenta */}
        <div className="text-center">
          <p className="caption-4 text-white/50">
            {paid > 0 ? "Falta cobrar" : "Total"}
          </p>
          <p className="heading-2 tabular-nums">{usd(left)}</p>
          {paid > 0 && (
            <p className="caption-5 mt-1 tabular-nums text-white/60">
              Cuenta {usd(total)} · ya pagaron {usd(paid)}
            </p>
          )}
          {pending > 0 && (
            <p className="caption-5 mt-2 text-white/60">
              {pending === 1
                ? "Hay 1 ronda sin entregar."
                : `Hay ${pending} rondas sin entregar.`}{" "}
              Al cerrar la cuenta se marcan como entregadas.
            </p>
          )}
        </div>

        {payments.length > 0 && (
          <section aria-label="Pagos hechos">
            <h3 className="caption-4 mb-2 text-white/50">
              Pagos de esta cuenta
            </h3>
            <ul className="space-y-2">
              {payments.map((p) => (
                <li key={p.id} className="body-5 flex items-center gap-2">
                  {p.method === "efectivo" ? (
                    <Money size={16} aria-hidden />
                  ) : (
                    <Bank size={16} aria-hidden />
                  )}
                  <span className="tabular-nums">{usd(toCents(p.amount))}</span>
                  <span className="caption-5 text-white/60">
                    {clock(p.created_at)} · {people[p.created_by] ?? ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => voidPayment(p)}
                    className="focus-ring caption-3 ml-auto rounded-full px-2 py-1 text-red-300 transition duration-300 ease-soft hover:bg-red-500/10"
                  >
                    Anular
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Cómo se cobra */}
        <section className="space-y-3" aria-label="Forma de dividir">
          <Segmented
            label="Cómo cobrar"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setReceived("");
              setPick({});
            }}
            options={[
              { value: "todo", label: "Todo junto" },
              { value: "platos", label: "Cada quien lo suyo" },
            ]}
          />

          {mode === "platos" && (
            <div className="space-y-3">
              <p className="title-3 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-500">
                  <User size={14} weight="bold" aria-hidden />
                </span>
                Persona {person}: toca lo que consumió
              </p>
              <ul className="grid grid-cols-2 gap-2">
                {lines
                  .filter((l) => l.free > 0)
                  .map((l) => {
                    const n = pick[l.key] ?? 0;
                    const full = n >= l.free;
                    return (
                      <li key={l.key} className="relative">
                        <button
                          type="button"
                          onClick={() => !full && setPick({ ...pick, [l.key]: n + 1 })}
                          aria-label={`Agregar ${l.name} a la persona ${person}`}
                          className={`focus-ring flex h-full w-full flex-col justify-between gap-2 rounded-2xl p-3 text-left transition duration-300 ease-soft active:scale-[0.96] ${
                            n > 0 ? "bg-brand-500/20 ring-2 ring-brand-500" : "bg-raised ring-1 ring-line hover:ring-white/30"
                          } ${full ? "cursor-default" : ""}`}
                        >
                          <span className="title-4 line-clamp-2 pr-6">{l.name}</span>
                          <span className="caption-5 flex flex-wrap items-center gap-1 tabular-nums text-white/50">
                            {usd(l.unit)} · quedan {l.free - n}
                            {l.toGo && (
                              <span className="flex items-center gap-1 text-sky-300">
                                <Bag size={12} aria-hidden /> llevar, con tarrina
                              </span>
                            )}
                          </span>
                        </button>
                        {n > 0 && (
                          <>
                            <span className="caption-3 pointer-events-none absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-500 px-1 tabular-nums">
                              {n}
                            </span>
                            <button
                              type="button"
                              onClick={() => setPick({ ...pick, [l.key]: n - 1 })}
                              aria-label={`Quitar un ${l.name}`}
                              className="focus-ring absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-night/70 text-white/80 transition duration-300 ease-soft hover:bg-night active:scale-[0.9]"
                            >
                              <Minus size={12} weight="bold" aria-hidden />
                            </button>
                          </>
                        )}
                      </li>
                    );
                  })}
              </ul>
              {lines.some((l) => l.free === 0) && (
                <p className="caption-5 text-white/60">
                  Ya pagado: {lines.filter((l) => l.free === 0).map((l) => l.name).join(", ")}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Forma de pago */}
        <section className="space-y-3" aria-label="Forma de pago">
          <Segmented
            label="Forma de pago"
            value={method}
            onChange={setMethod}
            options={[
              {
                value: "efectivo",
                label: (
                  <>
                    <Money size={16} weight="bold" aria-hidden /> Efectivo
                  </>
                ),
              },
              {
                value: "transferencia",
                label: (
                  <>
                    <Bank size={16} weight="bold" aria-hidden /> Transferencia
                  </>
                ),
              },
            ]}
          />

          {method === "efectivo" && amount > 0 && (
            <>
              <MoneyInput
                label="¿Con cuánto paga el cliente?"
                value={received}
                onChange={setReceived}
                big
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setReceived((amount / 100).toFixed(2))}
                  className="focus-ring button-sm rounded-full bg-raised px-3 py-2 transition duration-300 ease-soft hover:bg-line active:scale-[0.98]"
                >
                  Exacto
                </button>
                {likelyBills(amount).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setReceived((b / 100).toFixed(2))}
                    className="focus-ring button-sm rounded-full bg-raised px-3 py-2 tabular-nums transition duration-300 ease-soft hover:bg-line active:scale-[0.98]"
                  >
                    {usd(b)}
                  </button>
                ))}
              </div>
              {change !== null && (
                <div
                  className={`flex items-baseline justify-between pt-2 ${change >= 0 ? "text-emerald-300" : "text-red-300"}`}
                >
                  <span className="title-2">
                    {change >= 0 ? "Vuelto" : "Falta"}
                  </span>
                  <span className="heading-3 tabular-nums">
                    {usd(Math.abs(change))}
                  </span>
                </div>
              )}
            </>
          )}
          {method === "transferencia" && (
            <p className="body-6 text-white/50">
              Revisa en el celular que la transferencia llegó antes de cobrar.
            </p>
          )}
        </section>

        <PrimaryButton onClick={pay} disabled={!canPay} tone="brand">
          {busy
            ? "Cobrando…"
            : amount > 0
              ? mode === "platos"
                ? `Cobrar ${usd(amount)} a la persona ${person}`
                : `Cobrar ${usd(amount)}`
              : mode === "platos"
                ? `Toca lo que consumió la persona ${person}`
                : "Cobrar"}
        </PrimaryButton>
      </div>
    </Sheet>
  );
}
