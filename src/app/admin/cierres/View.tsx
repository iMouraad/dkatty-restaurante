"use client";

import { useCallback, useRef, useState } from "react";
import { CaretRight, LockOpen } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabase";
import { useLiveRefresh } from "@/lib/hooks";
import { clock } from "@/lib/format";
import type { CashMovement, CashSession, Payment } from "@/lib/types";
import { Empty, Loading } from "@/components/ui";
import { Sheet } from "@/components/carta/Sheet";
import { toCents, usd } from "@/app/caja/parts";

/** El cierre tal como lo guarda la caja, con quién la cerró, el conteo y la nota */
type Session = CashSession & {
  closed_by: string | null;
  count_detail: { billetes?: Record<string, number>; monedas?: Record<string, number> } | null;
  notes: string | null;
};

const DIAS = 30;

type DetailData = { payments: Payment[]; movements: CashMovement[] };

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" });

/** Diferencia entre lo contado y lo que debía haber, en centavos */
const diffOf = (s: Session) => toCents(s.counted_cash) - toCents(s.expected_cash);

function Diff({ cents, big = false }: { cents: number; big?: boolean }) {
  const tone = cents === 0 ? "text-emerald-300" : cents > 0 ? "text-amber-200" : "text-red-300";
  const text = cents === 0 ? "Cuadró" : cents > 0 ? `Sobraron ${usd(cents)}` : `Faltaron ${usd(-cents)}`;
  return <span className={`${big ? "title-2" : "title-4"} tabular-nums ${tone}`}>{text}</span>;
}

// Historial de cierres de caja: cuánto debía haber, cuánto se contó y quién la cerró.
export default function AdminCierres() {
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<DetailData | "error" | null>(null);
  const asked = useRef<number | null>(null);
  // Desde cuándo se cuentan los últimos 30 días (se fija al cargar, no al dibujar)
  const [since, setSince] = useState(0);

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([
      supabase.from("cash_sessions").select("*").order("opened_at", { ascending: false }).limit(90),
      supabase.from("profiles").select("id, full_name"),
    ]);
    if (s.error) return;
    setSince(Date.now() - DIAS * 86400000);
    setSessions(s.data as Session[]);
    if (!p.error) setNames(Object.fromEntries(p.data.map((x) => [x.id, x.full_name])));
  }, []);

  useLiveRefresh(["cash_sessions"], load, true, 60000);

  // Al tocar un cierre se abre el panel y se traen sus cobros y retiros
  async function openDetail(id: number) {
    asked.current = id;
    setOpenId(id);
    setDetail(null);
    const [p, m] = await Promise.all([
      supabase.from("payments").select("*").eq("session_id", id),
      supabase.from("cash_movements").select("*").eq("session_id", id).order("id"),
    ]);
    if (asked.current !== id) return; // ya tocaron otro cierre
    setDetail(p.error || m.error ? "error" : { payments: p.data as Payment[], movements: m.data as CashMovement[] });
  }

  if (!sessions) return <Loading />;

  const who = (id: string | null) => (id ? (names[id] ?? "Alguien del personal") : "Sin registrar");
  const current = sessions.find((s) => !s.closed_at);
  const closed = sessions.filter((s) => s.closed_at && s.counted_cash !== null && s.expected_cash !== null);

  const recent = closed.filter((s) => new Date(s.closed_at!).getTime() >= since);
  const faltante = recent.reduce((t, s) => t + Math.min(0, diffOf(s)), 0);
  const sobrante = recent.reduce((t, s) => t + Math.max(0, diffOf(s)), 0);
  const conFaltante = recent.filter((s) => diffOf(s) < 0).length;

  const selected = sessions.find((s) => s.id === openId) ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-5">Cierres de caja</h1>
        <p className="body-6 mt-1 text-white/50">
          Cada vez que se cierra la caja queda aquí: cuánto debía haber, cuánto se contó y quién la cerró.
        </p>
      </div>

      {current && (
        <div className="flex items-center gap-3 rounded-3xl bg-panel p-4 ring-1 ring-line">
          <LockOpen size={22} weight="bold" className="shrink-0 text-emerald-300" aria-hidden />
          <p className="body-6 text-white/70">
            <span className="body-5 text-white">Caja abierta ahora</span> · la abrió {who(current.opened_by)} el{" "}
            {day(current.opened_at)} a las {clock(current.opened_at)} con {usd(toCents(current.opening_amount))}
          </p>
        </div>
      )}

      <section aria-label={`Últimos ${DIAS} días`} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={`Cierres en ${DIAS} días`} value={String(recent.length)} />
        <Stat
          label="Veces que faltó dinero"
          value={String(conFaltante)}
          tone={conFaltante ? "text-red-300" : undefined}
        />
        <Stat label="Total que faltó" value={usd(-faltante)} tone={faltante ? "text-red-300" : undefined} />
        <Stat label="Total que sobró" value={usd(sobrante)} tone={sobrante ? "text-amber-200" : undefined} />
      </section>

      {closed.length === 0 ? (
        <Empty>Todavía no se ha cerrado la caja. El primer cierre aparecerá aquí.</Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl bg-panel ring-1 ring-line">
          {closed.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => void openDetail(s.id)}
                className="focus-ring flex w-full items-center gap-4 px-4 py-4 text-left transition duration-300 ease-soft hover:bg-raised lg:px-6"
              >
                <div className="min-w-0 flex-1">
                  <p className="title-3 first-letter:uppercase">{day(s.closed_at!)}</p>
                  <p className="caption-5 mt-1 text-white/50">
                    {clock(s.opened_at)} a {clock(s.closed_at!)} · cerró {who(s.closed_by)}
                    {s.notes && " · con nota"}
                  </p>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="caption-5 text-white/50">Debía haber / se contó</p>
                  <p className="body-5 tabular-nums">
                    {usd(toCents(s.expected_cash))} / {usd(toCents(s.counted_cash))}
                  </p>
                </div>
                <div className="w-32 text-right">
                  <Diff cents={diffOf(s)} />
                </div>
                <CaretRight size={16} className="shrink-0 text-white/40" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <Sheet open onClose={() => setOpenId(null)} title={`Cierre del ${day(selected.closed_at ?? selected.opened_at)}`}>
          <Detail session={selected} data={detail} who={who} />
        </Sheet>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-3xl bg-panel p-4 ring-1 ring-line lg:p-6">
      <div className="caption-2 text-white/50">{label}</div>
      <div className={`heading-5 mt-1 tabular-nums ${tone ?? ""}`}>{value}</div>
    </div>
  );
}

/** El detalle de un cierre: de dónde sale lo que debía haber, el conteo, los retiros y la nota */
function Detail({
  session: s,
  data,
  who,
}: {
  session: Session;
  data: DetailData | "error" | null;
  who: (id: string | null) => string;
}) {
  if (data === "error")
    return <p className="body-6 py-6 text-red-300">No se pudo cargar el detalle. Ciérralo y vuelve a abrirlo.</p>;
  if (!data) return <Loading />;

  const sum = (list: { amount: number }[]) => list.reduce((t, x) => t + toCents(x.amount), 0);
  const cash = sum(data.payments.filter((p) => p.method === "efectivo"));
  const transfer = sum(data.payments.filter((p) => p.method !== "efectivo"));
  const ingresos = data.movements.filter((m) => m.kind === "ingreso");
  const retiros = data.movements.filter((m) => m.kind === "retiro");

  const conteo = [
    ...Object.entries(s.count_detail?.billetes ?? {}).map(([d, n]) => ({ d: Number(d), n, kind: "billete" })),
    ...Object.entries(s.count_detail?.monedas ?? {}).map(([d, n]) => ({ d: Number(d), n, kind: "moneda" })),
  ].filter((x) => x.n > 0);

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
    <div className="space-y-6 pb-2">
      <p className="body-6 text-white/60">
        La abrió {who(s.opened_by)} a las {clock(s.opened_at)}
        {s.closed_at && (
          <>
            {" "}
            y la cerró {who(s.closed_by)} a las {clock(s.closed_at)}
          </>
        )}
      </p>

      <section aria-label="Lo que debía haber">
        {row("Caja inicial (sueltos)", toCents(s.opening_amount))}
        {row("Cobros en efectivo", cash, "+ ")}
        {ingresos.length > 0 && row("Dinero que se puso", sum(ingresos), "+ ")}
        {row("Dinero que se sacó", sum(retiros), "− ", "text-red-300")}
        <div className="mt-2 flex items-baseline justify-between border-t border-line pt-3">
          <span className="title-3">Debía haber en efectivo</span>
          <span className="heading-6 tabular-nums">{usd(toCents(s.expected_cash))}</span>
        </div>
        <div className="flex items-baseline justify-between pt-1">
          <span className="title-3">Se contó</span>
          <span className="heading-6 tabular-nums">{usd(toCents(s.counted_cash))}</span>
        </div>
        <div className="pt-2 text-right">
          <Diff cents={diffOf(s)} big />
        </div>
        <p className="caption-5 mt-3 tabular-nums text-white/60">
          Transferencias de ese día: {usd(transfer)} (no están en la caja)
        </p>
      </section>

      {s.notes && (
        <section aria-label="Nota del cierre" className="rounded-2xl bg-raised p-4">
          <p className="caption-4 text-white/50">Nota de quien cerró</p>
          <p className="body-6 mt-1 whitespace-pre-line">{s.notes}</p>
        </section>
      )}

      {data.movements.length > 0 && (
        <section aria-label="Dinero que entró y salió de la caja">
          <h3 className="title-3 mb-1">Dinero que entró y salió</h3>
          <ul className="divide-y divide-line">
            {data.movements.map((m) => (
              <li key={m.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="body-5">
                    {m.reason}
                    {m.detail && <span className="body-6 text-white/60"> · {m.detail}</span>}
                  </p>
                  <p className="caption-5 mt-1 text-white/50">
                    {clock(m.created_at)} · {who(m.created_by)}
                  </p>
                </div>
                <span className={`body-4 tabular-nums ${m.kind === "retiro" ? "text-red-300" : "text-emerald-300"}`}>
                  {m.kind === "retiro" ? "− " : "+ "}
                  {usd(toCents(m.amount))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {conteo.length > 0 && (
        <section aria-label="Cómo se contó">
          <h3 className="title-3 mb-1">Cómo se contó</h3>
          <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
            {conteo.map((x) => (
              <li key={`${x.kind}-${x.d}`} className="body-6 flex justify-between py-1 tabular-nums text-white/70">
                <span>
                  {x.kind === "billete" ? "Billetes" : "Monedas"} de {x.d >= 100 ? usd(x.d) : `${x.d}¢`}
                </span>
                <span className="text-white">x{x.n}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
