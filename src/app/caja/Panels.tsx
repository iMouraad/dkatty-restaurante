"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bank,
  LockSimple,
  Money,
} from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { clock } from "@/lib/format";
import type {
  CashMovement,
  CashSession,
  DiningTable,
  Payment,
} from "@/lib/types";
import { Sheet } from "@/components/carta/Sheet";
import {
  MoneyInput,
  parseMoney,
  PrimaryButton,
  Segmented,
  toCents,
  usd,
} from "./parts";

export type Totals = {
  opening: number;
  cash: number;
  transfer: number;
  ingresos: number;
  retiros: number;
  expected: number;
};

export function totalsOf(
  session: CashSession,
  payments: Payment[],
  movements: CashMovement[],
): Totals {
  const opening = toCents(session.opening_amount);
  const cash = payments
    .filter((p) => p.method === "efectivo")
    .reduce((s, p) => s + toCents(p.amount), 0);
  const transfer = payments
    .filter((p) => p.method !== "efectivo")
    .reduce((s, p) => s + toCents(p.amount), 0);
  const ingresos = movements
    .filter((m) => m.kind === "ingreso")
    .reduce((s, m) => s + toCents(m.amount), 0);
  const retiros = movements
    .filter((m) => m.kind === "retiro")
    .reduce((s, m) => s + toCents(m.amount), 0);
  return {
    opening,
    cash,
    transfer,
    ingresos,
    retiros,
    expected: opening + cash + ingresos - retiros,
  };
}

const REASONS = {
  retiro: [
    "Proveedor",
    "Compras",
    "Gasolina",
    "Adelanto a empleado",
    "Pago a empleado",
    "Otro",
  ],
  ingreso: ["Más sueltos", "Devolución", "Otro"],
} as const;

const DETAIL_HINT: Record<string, string> = {
  Proveedor: "¿A quién? Ej: quesero, pollo, gas",
  Compras: "¿Qué se compró?",
  Gasolina: "¿Para qué vehículo o quién?",
  "Adelanto a empleado": "Nombre del empleado",
  "Pago a empleado": "Nombre del empleado",
  "Más sueltos": "¿Quién los trajo?",
  Devolución: "¿Quién devolvió y por qué?",
  Otro: "Explica para qué",
};

/** Sacar o poner dinero en caja, siempre con motivo. Queda registrado quién lo hizo. */
export function MovementSheet({
  kind,
  onClose,
  onDone,
  show,
}: {
  kind: "retiro" | "ingreso";
  onClose: () => void;
  onDone: () => void;
  show: (text: string, kind?: "ok" | "error") => void;
}) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState<string>(REASONS[kind][0]);
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const cents = parseMoney(amount);
  const needsDetail = reason === "Otro" || reason.includes("empleado");
  const ok =
    cents !== null && cents > 0 && (!needsDetail || detail.trim().length > 1);

  async function save() {
    setBusy(true);
    const { error } = await supabase.rpc("add_cash_movement", {
      p_kind: kind,
      p_amount: (cents ?? 0) / 100,
      p_reason: reason,
      p_detail: detail,
    });
    setBusy(false);
    if (error) {
      show(errorText(error), "error");
      return;
    }
    show(
      kind === "retiro"
        ? `Se registró la salida de ${usd(cents ?? 0)}`
        : `Se registró el ingreso de ${usd(cents ?? 0)}`,
    );
    onDone();
    onClose();
  }

  return (
    <Sheet
      open
      onClose={() => !busy && onClose()}
      title={
        kind === "retiro" ? "Sacar dinero de caja" : "Poner dinero en caja"
      }
    >
      <div className="space-y-4">
        <MoneyInput
          label="¿Cuánto?"
          value={amount}
          onChange={setAmount}
          big
          autoFocus
        />
        <div>
          <p className="caption-1 mb-2 text-white/70">¿Para qué?</p>
          <div className="flex flex-wrap gap-2">
            {REASONS[kind].map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={reason === r}
                onClick={() => setReason(r)}
                className={`focus-ring button-sm rounded-full px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                  reason === r
                    ? "bg-white text-night"
                    : "bg-raised text-white/70 ring-1 ring-line hover:text-white"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="caption-1 text-white/70">
            Detalle {needsDetail ? "" : "(opcional)"}
          </span>
          <input
            className="body-3 mt-2 w-full rounded-xl bg-raised px-3 py-3 text-white ring-1 ring-line outline-none placeholder:text-white/30 focus:ring-2 focus:ring-brand-500"
            placeholder={DETAIL_HINT[reason]}
            maxLength={200}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
          />
        </label>
        <PrimaryButton
          onClick={save}
          disabled={!ok || busy}
          tone={kind === "retiro" ? "red" : "white"}
        >
          {busy
            ? "Guardando…"
            : kind === "retiro"
              ? `Sacar ${cents ? usd(cents) : ""}`
              : `Poner ${cents ? usd(cents) : ""}`}
        </PrimaryButton>
      </div>
    </Sheet>
  );
}

/** Todo lo que pasó en la caja desde que se abrió, lo más nuevo arriba */
export function Movimientos({
  session,
  payments,
  movements,
  tables,
  people,
  onMove,
}: {
  session: CashSession;
  payments: Payment[];
  movements: CashMovement[];
  tables: DiningTable[];
  people: Record<string, string>;
  onMove: (kind: "retiro" | "ingreso") => void;
}) {
  const tableNo = (id: string) =>
    tables.find((t) => t.id === id)?.number ?? "?";
  const events = [
    ...payments.map((p) => ({
      at: p.created_at,
      key: `p${p.id}`,
      p,
      m: null as CashMovement | null,
    })),
    ...movements.map((m) => ({
      at: m.created_at,
      key: `m${m.id}`,
      p: null as Payment | null,
      m,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onMove("retiro")}
          className="focus-ring button-md flex items-center justify-center gap-2 rounded-full bg-panel px-3 py-3 text-red-300 transition duration-300 ease-soft hover:bg-raised active:scale-[0.98]"
        >
          <ArrowUp size={18} weight="bold" aria-hidden /> Sacar dinero
        </button>
        <button
          type="button"
          onClick={() => onMove("ingreso")}
          className="focus-ring button-md flex items-center justify-center gap-2 rounded-full bg-panel px-3 py-3 text-emerald-300 transition duration-300 ease-soft hover:bg-raised active:scale-[0.98]"
        >
          <ArrowDown size={18} weight="bold" aria-hidden /> Poner dinero
        </button>
      </div>

      <ul className="divide-y divide-line">
        {events.map(({ key, p, m }) =>
          p ? (
            <li key={key} className="flex items-center gap-3 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/5 text-white/70">
                {p.method === "efectivo" ? (
                  <Money size={18} aria-hidden />
                ) : (
                  <Bank size={18} aria-hidden />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="title-4">
                  Mesa {tableNo(p.table_id)} ·{" "}
                  {p.method === "efectivo" ? "Efectivo" : "Transferencia"}
                </p>
                <p className="caption-5 text-white/50">
                  {clock(p.created_at)} · {people[p.created_by] ?? ""}
                  {p.change ? ` · vuelto ${usd(toCents(p.change))}` : ""}
                </p>
              </div>
              <span className="body-4 tabular-nums">
                +{usd(toCents(p.amount))}
              </span>
            </li>
          ) : m ? (
            <li key={key} className="flex items-center gap-3 py-3">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  m.kind === "retiro"
                    ? "bg-red-500/15 text-red-300"
                    : "bg-emerald-500/15 text-emerald-200"
                }`}
              >
                {m.kind === "retiro" ? (
                  <ArrowUp size={18} weight="bold" aria-hidden />
                ) : (
                  <ArrowDown size={18} weight="bold" aria-hidden />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="title-4">
                  {m.reason}
                  {m.detail ? `: ${m.detail}` : ""}
                </p>
                <p className="caption-5 text-white/50">
                  {clock(m.created_at)} · {people[m.created_by] ?? ""}
                </p>
              </div>
              <span
                className={`body-4 tabular-nums ${m.kind === "retiro" ? "text-red-300" : "text-emerald-300"}`}
              >
                {m.kind === "retiro" ? "−" : "+"}
                {usd(toCents(m.amount))}
              </span>
            </li>
          ) : null,
        )}
        <li className="flex items-center gap-3 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/5 text-white/70">
            <LockSimple size={18} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="title-4">Caja abierta con sueltos</p>
            <p className="caption-5 text-white/50">
              {clock(session.opened_at)} · {people[session.opened_by] ?? ""}
            </p>
          </div>
          <span className="body-4 tabular-nums">
            {usd(toCents(session.opening_amount))}
          </span>
        </li>
      </ul>
    </div>
  );
}

const BILLS = [2000, 1000, 500, 100];
const COINS = [100, 50, 25, 10, 5, 1];

/** Cierre: el sistema calcula cuánto debería haber y se compara con lo que se cuenta. */
export function Cierre({
  totals,
  openTables,
  onClosed,
  show,
}: {
  totals: Totals;
  openTables: number;
  onClosed: () => void;
  show: (text: string, kind?: "ok" | "error") => void;
}) {
  const [how, setHow] = useState<"contar" | "total">("contar");
  const [bills, setBills] = useState<Record<number, number>>({});
  const [coins, setCoins] = useState<Record<number, number>>({});
  const [typed, setTyped] = useState("");
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const counted =
    how === "contar"
      ? BILLS.reduce((s, d) => s + d * (bills[d] ?? 0), 0) +
        COINS.reduce((s, d) => s + d * (coins[d] ?? 0), 0)
      : parseMoney(typed);
  const diff = counted === null ? null : counted - totals.expected;

  async function close() {
    if (counted === null) return;
    setBusy(true);
    const { error } = await supabase.rpc("close_cash_session", {
      p_counted: counted / 100,
      p_detail: how === "contar" ? { billetes: bills, monedas: coins } : null,
      p_notes: notes,
    });
    setBusy(false);
    if (error) {
      show(errorText(error), "error");
      return;
    }
    setConfirm(false);
    show("Caja cerrada");
    onClosed();
  }

  const row = (label: string, cents: number, sign = "", tone = "") => (
    <div className="flex items-baseline justify-between py-1">
      <span className="body-6 text-white/60">{label}</span>
      <span className={`body-4 tabular-nums ${tone}`}>
        {sign}
        {usd(cents)}
      </span>
    </div>
  );

  return (
    <div className="space-y-6">
      <section aria-label="Lo que debería haber">
        {row("Caja inicial (sueltos)", totals.opening)}
        {row("Cobros en efectivo", totals.cash, "+ ")}
        {totals.ingresos > 0 &&
          row("Dinero que se puso", totals.ingresos, "+ ")}
        {row("Dinero que se sacó", totals.retiros, "− ", "text-red-300")}
        <div className="mt-2 flex items-baseline justify-between border-t border-line pt-3">
          <span className="title-3">Debería haber en efectivo</span>
          <span className="heading-5 tabular-nums">{usd(totals.expected)}</span>
        </div>
        <p className="caption-5 mt-3 text-white/60 tabular-nums">
          Transferencias de hoy: {usd(totals.transfer)} (no están en la caja)
        </p>
      </section>

      {openTables > 0 && (
        <p className="body-6 text-amber-200">
          {openTables === 1
            ? "Hay 1 mesa sin cobrar."
            : `Hay ${openTables} mesas sin cobrar.`}{" "}
          Puedes cerrar igual y cobrarlas con la caja de mañana.
        </p>
      )}

      <section className="space-y-3" aria-label="Contar el dinero">
        <Segmented
          label="Cómo contar"
          value={how}
          onChange={setHow}
          options={[
            { value: "contar", label: "Contar billetes" },
            { value: "total", label: "Escribir total" },
          ]}
        />
        {how === "contar" ? (
          <div className="grid gap-4 md:grid-cols-2">
            <DenomList
              title="Billetes"
              denoms={BILLS}
              values={bills}
              onChange={setBills}
            />
            <DenomList
              title="Monedas"
              denoms={COINS}
              values={coins}
              onChange={setCoins}
            />
          </div>
        ) : (
          <MoneyInput
            label="¿Cuánto contaste en total?"
            value={typed}
            onChange={setTyped}
            big
          />
        )}
      </section>

      {counted !== null && diff !== null && (
        <div
          className={`border-t border-line pt-4 ${
            diff === 0
              ? "text-emerald-300"
              : diff > 0
                ? "text-amber-200"
                : "text-red-300"
          }`}
        >
          <div className="flex items-baseline justify-between">
            <span className="title-2">Contaste</span>
            <span className="heading-5 tabular-nums">{usd(counted)}</span>
          </div>
          <p className="title-3 mt-1">
            {diff === 0
              ? "La caja cuadra"
              : diff > 0
                ? `Sobran ${usd(diff)}`
                : `Faltan ${usd(-diff)}`}
          </p>
        </div>
      )}

      <label className="block">
        <span className="caption-1 text-white/70">
          Nota del cierre (opcional)
        </span>
        <textarea
          rows={2}
          maxLength={300}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ej: faltan $2 porque se dio mal un vuelto"
          className="body-3 mt-2 w-full resize-none rounded-xl bg-raised px-3 py-2 text-white ring-1 ring-line outline-none placeholder:text-white/30 focus:ring-2 focus:ring-brand-500"
        />
      </label>

      <PrimaryButton
        onClick={() => setConfirm(true)}
        disabled={counted === null}
      >
        <LockSimple size={20} weight="bold" aria-hidden /> Cerrar caja
      </PrimaryButton>

      {confirm && counted !== null && diff !== null && (
        <Sheet
          open
          onClose={() => !busy && setConfirm(false)}
          title="¿Cerrar la caja?"
        >
          <p className="body-6 text-white/60">
            Contaste {usd(counted)} y debería haber {usd(totals.expected)}.{" "}
            {diff === 0
              ? "La caja cuadra."
              : diff > 0
                ? `Sobran ${usd(diff)}.`
                : `Faltan ${usd(-diff)}.`}{" "}
            Después de cerrar ya no se pueden registrar más cobros hasta abrir
            otra vez.
          </p>
          <div className="mt-6 space-y-2">
            <PrimaryButton onClick={close} disabled={busy}>
              {busy ? "Cerrando…" : "Sí, cerrar caja"}
            </PrimaryButton>
            <button
              type="button"
              onClick={() => setConfirm(false)}
              className="focus-ring button-sm w-full rounded-xl py-3 text-white/60 transition duration-300 ease-soft hover:text-white"
            >
              Seguir contando
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function DenomList({
  title,
  denoms,
  values,
  onChange,
}: {
  title: string;
  denoms: number[];
  values: Record<number, number>;
  onChange: (v: Record<number, number>) => void;
}) {
  const sum = denoms.reduce((s, d) => s + d * (values[d] ?? 0), 0);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="title-3">{title}</h3>
        <span className="body-4 tabular-nums text-white/60">{usd(sum)}</span>
      </div>
      <ul className="space-y-2">
        {denoms.map((d) => (
          <li key={d} className="flex items-center justify-between gap-3">
            <span className="body-2 w-16 tabular-nums">
              {d >= 100 ? `$${d / 100}` : `${d}¢`}
            </span>
            <span className="caption-5 flex-1 text-right tabular-nums text-white/60">
              {usd(d * (values[d] ?? 0))}
            </span>
            <input
              inputMode="numeric"
              aria-label={`Cantidad de ${title.toLowerCase()} de ${usd(d)}`}
              placeholder="0"
              value={values[d] ? String(values[d]) : ""}
              onChange={(e) =>
                onChange({
                  ...values,
                  [d]: Math.min(
                    9999,
                    Number(e.target.value.replace(/\D/g, "")) || 0,
                  ),
                })
              }
              className="title-3 w-20 rounded-xl bg-raised px-3 py-2 text-center tabular-nums text-white ring-1 ring-line outline-none placeholder:text-white/20 focus:ring-2 focus:ring-brand-500"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
