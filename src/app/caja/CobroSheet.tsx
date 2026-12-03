"use client";

import { useMemo, useState } from "react";
import { Bag, Bank, CheckCircle, Money } from "@phosphor-icons/react";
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
  Stepper,
  toCents,
  usd,
} from "./parts";

type Mode = "todo" | "partes" | "platos";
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
      const key = `${i.product_name}|${unit}|${i.to_go}`;
      const free = i.quantity - (paid.get(i.id) ?? 0);
      const line = map.get(key) ?? {
        key,
        name: i.product_name,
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
  const [people_, setPeople] = useState(2);
  const [pick, setPick] = useState<Record<string, number>>({});
  const [method, setMethod] = useState<Method>("efectivo");
  const [received, setReceived] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ change: number | null } | null>(null);

  const picked = lines.reduce((s, l) => s + (pick[l.key] ?? 0) * l.unit, 0);
  const amount =
    mode === "todo"
      ? left
      : mode === "partes"
        ? people_ <= 1
          ? left
          : Math.round(left / people_)
        : Math.min(picked, left);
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
      `Pago registrado${thisChange ? `. Vuelto ${usd(thisChange)}` : ""}. Falta ${usd(remaining)}`,
    );
    setReceived("");
    setPick({});
    if (mode === "partes") setPeople((n) => Math.max(1, n - 1));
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
            <p className="caption-5 mt-1 tabular-nums text-white/40">
              Cuenta {usd(total)} · ya pagaron {usd(paid)}
            </p>
          )}
          {pending > 0 && (
            <p className="caption-5 mt-2 text-white/40">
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
                  <span className="caption-5 text-white/40">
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
            }}
            options={[
              { value: "todo", label: "Todo junto" },
              { value: "partes", label: "En partes" },
              { value: "platos", label: "Por platos" },
            ]}
          />

          {mode === "partes" && (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="title-4">Personas que faltan pagar</p>
                <p className="caption-5 text-white/50 tabular-nums">
                  Cada una paga {usd(amount)}
                </p>
              </div>
              <Stepper
                value={people_}
                onChange={setPeople}
                min={1}
                max={30}
                label="personas"
              />
            </div>
          )}

          {mode === "platos" && (
            <ul className="divide-y divide-line">
              {lines.map((l) => (
                <li
                  key={l.key}
                  className={`flex items-center gap-3 py-3 ${l.free === 0 ? "opacity-40" : ""}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="title-4">{l.name}</p>
                    <p className="caption-5 flex items-center gap-1 text-white/50 tabular-nums">
                      {usd(l.unit)} c/u ·{" "}
                      {l.free === 0 ? "ya pagado" : `quedan ${l.free}`}
                      {l.toGo && (
                        <span className="flex items-center gap-1 text-sky-300">
                          · <Bag size={12} aria-hidden /> llevar
                        </span>
                      )}
                    </p>
                  </div>
                  {l.free > 0 && (
                    <Stepper
                      value={pick[l.key] ?? 0}
                      onChange={(n) => setPick({ ...pick, [l.key]: n })}
                      max={l.free}
                      label={l.name}
                    />
                  )}
                </li>
              ))}
            </ul>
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
              ? `Cobrar ${usd(amount)}`
              : mode === "platos"
                ? "Elige los platos"
                : "Cobrar"}
        </PrimaryButton>
      </div>
    </Sheet>
  );
}
