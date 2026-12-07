"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TrendDown, TrendUp } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabase";
import { money } from "@/lib/format";

type Range = "7" | "30" | "90" | "custom";
type Day = { key: string; date: Date; total: number; orders: number };

const DAY_MS = 86400000;

/** Fecha local en formato AAAA-MM-DD (para los campos de fecha y para agrupar). */
const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
/** Día local de hace `n` días. */
function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dayKey(d);
}
const shortDate = (d: Date) => d.toLocaleDateString("es-EC", { day: "numeric", month: "short" });
const longDate = (d: Date) => d.toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" });

/**
 * Ventas cobradas por día en un gráfico de líneas, con filtro de fechas,
 * el mejor y el peor día del periodo y una tabla con los números.
 */
export function SalesChart() {
  const [today] = useState(() => dayKey(new Date()));
  const [range, setRange] = useState<Range>("30");
  const [from, setFrom] = useState(() => daysAgo(29));
  const [to, setTo] = useState(today);
  const [rows, setRows] = useState<{ total: number; paid_at: string }[] | null>(null);
  const [showTable, setShowTable] = useState(false);

  function pick(r: Range) {
    setRange(r);
    if (r !== "custom") {
      setFrom(daysAgo(Number(r) - 1));
      setTo(today);
    }
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      const end = new Date(fromKey(to).getTime() + DAY_MS);
      const { data } = await supabase
        .from("orders")
        .select("total, paid_at")
        .gte("paid_at", fromKey(from).toISOString())
        .lt("paid_at", end.toISOString())
        .neq("status", "cancelado");
      if (alive) setRows((data as { total: number; paid_at: string }[]) ?? []);
    })();
    return () => {
      alive = false;
    };
  }, [from, to]);

  const days = useMemo<Day[]>(() => {
    const map = new Map<string, Day>();
    const start = fromKey(from);
    const end = fromKey(to);
    for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
      const d = new Date(t);
      map.set(dayKey(d), { key: dayKey(d), date: d, total: 0, orders: 0 });
    }
    for (const r of rows ?? []) {
      const day = map.get(dayKey(new Date(r.paid_at)));
      if (day) {
        day.total += Number(r.total);
        day.orders += 1;
      }
    }
    return [...map.values()];
  }, [rows, from, to]);

  const total = days.reduce((s, d) => s + d.total, 0);
  const withSales = days.filter((d) => d.total > 0);
  const best = withSales.reduce<Day | null>((b, d) => (!b || d.total > b.total ? d : b), null);
  const worst = withSales.reduce<Day | null>((b, d) => (!b || d.total < b.total ? d : b), null);
  const average = withSales.length ? total / withSales.length : 0;

  return (
    <section aria-labelledby="ventas-dias" className="space-y-4 rounded-3xl bg-panel p-4 ring-1 ring-line lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="ventas-dias" className="heading-6">
            Ventas por día
          </h2>
          <p className="caption-2 text-white/50">Solo cuentas cobradas</p>
        </div>
        {/* Filtros en una sola fila */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-raised p-1" role="tablist" aria-label="Periodo">
            {(
              [
                ["7", "7 días"],
                ["30", "30 días"],
                ["90", "3 meses"],
                ["custom", "Fechas"],
              ] as [Range, string][]
            ).map(([r, label]) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={range === r}
                onClick={() => pick(r)}
                className={`focus-ring button-sm rounded-full px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                  range === r ? "bg-white text-night" : "text-white/60 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {range === "custom" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Desde"
                value={from}
                max={to}
                onChange={(e) => e.target.value && setFrom(e.target.value)}
                className="caption-2 rounded-xl bg-raised px-3 py-2 text-white ring-1 ring-line outline-none focus:ring-2 focus:ring-brand-500"
              />
              <span className="caption-2 text-white/60">a</span>
              <input
                type="date"
                aria-label="Hasta"
                value={to}
                min={from}
                max={today}
                onChange={(e) => e.target.value && setTo(e.target.value)}
                className="caption-2 rounded-xl bg-raised px-3 py-2 text-white ring-1 ring-line outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Total del periodo" value={money(total)} hint={`${withSales.length} días con ventas`} />
        <Tile label="Promedio por día" value={money(average)} hint="De los días con ventas" />
        <Tile
          label="Día que más vendió"
          value={best ? money(best.total) : "Sin datos"}
          hint={best ? longDate(best.date) : undefined}
          icon={<TrendUp size={16} weight="bold" className="text-emerald-400" aria-hidden />}
        />
        <Tile
          label="Día que menos vendió"
          value={worst ? money(worst.total) : "Sin datos"}
          hint={worst ? longDate(worst.date) : undefined}
          icon={<TrendDown size={16} weight="bold" className="text-red-400" aria-hidden />}
        />
      </div>

      {rows === null ? (
        <div className="h-64 animate-pulse rounded-2xl bg-raised" aria-label="Cargando el gráfico" />
      ) : withSales.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-line text-center">
          <p className="title-3">No hay ventas cobradas en estas fechas</p>
          <p className="caption-2 mt-1 text-white/50">Prueba con un periodo más largo.</p>
        </div>
      ) : (
        <LineChart days={days} bestKey={best?.key} worstKey={worst?.key} />
      )}

      {withSales.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowTable(!showTable)}
            className="min-h-11 lg:min-h-9 focus-ring caption-1 rounded-lg px-2 py-1 text-white/60 transition duration-300 ease-soft hover:bg-raised hover:text-white"
            aria-expanded={showTable}
          >
            {showTable ? "Ocultar tabla" : "Ver los números en tabla"}
          </button>
          {showTable && (
            <table className="body-6 mt-2 w-full">
              <thead className="caption-4 text-left text-white/50">
                <tr>
                  <th className="py-2 font-medium">Día</th>
                  <th className="py-2 text-right font-medium">Pedidos</th>
                  <th className="py-2 text-right font-medium">Ventas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...withSales].reverse().map((d) => (
                  <tr key={d.key}>
                    <td className="py-2 first-letter:uppercase">{longDate(d.date)}</td>
                    <td className="py-2 text-right tabular-nums">{d.orders}</td>
                    <td className="py-2 text-right tabular-nums">{money(d.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}

function Tile({ label, value, hint, icon }: { label: string; value: string; hint?: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-raised/60 p-4">
      <p className="caption-2 flex items-center gap-2 text-white/50">
        {icon}
        {label}
      </p>
      <p className="heading-6 mt-1 tabular-nums">{value}</p>
      {hint && <p className="caption-5 mt-1 text-white/60 first-letter:uppercase">{hint}</p>}
    </div>
  );
}

/** Gráfico de líneas en SVG con línea guía y cuadro al pasar el mouse o el dedo. */
function LineChart({ days, bestKey, worstKey }: { days: Day[]; bestKey?: string; worstKey?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = 260;
  const pad = { top: 16, right: 16, bottom: 28, left: 52 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(...days.map((d) => d.total), 1);
  // Escala redondeada hacia arriba para que las líneas guía caigan en números limpios
  const step = niceStep(max / 4);
  const top = Math.ceil(max / step) * step;
  const x = (i: number) => pad.left + (days.length === 1 ? innerW / 2 : (i / (days.length - 1)) * innerW);
  const y = (v: number) => pad.top + innerH - (v / top) * innerH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const path = days.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.total).toFixed(1)}`).join(" ");
  const labelEvery = Math.ceil(days.length / Math.max(2, Math.floor(innerW / 72)));
  const showDots = days.length <= 45;

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = days.length === 1 ? 0 : Math.round((px / rect.width) * (days.length - 1));
    setHover(Math.min(days.length - 1, Math.max(0, i)));
  }

  const h = hover !== null ? days[hover] : null;

  return (
    <div ref={box} className="relative">
      <svg width={width} height={height} role="img" aria-label="Gráfico de líneas con las ventas cobradas de cada día">
        {/* Líneas guía discretas */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.08)" />
            <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="12" fill="rgba(255,255,255,0.45)">
              ${t % 1 ? t.toFixed(2) : t}
            </text>
          </g>
        ))}
        {days.map((d, i) =>
          i % labelEvery === 0 || i === days.length - 1 ? (
            <text key={d.key} x={x(i)} y={height - 8} textAnchor="middle" fontSize="12" fill="rgba(255,255,255,0.45)">
              {shortDate(d.date)}
            </text>
          ) : null,
        )}

        <path d={path} fill="none" stroke="var(--color-brand-500)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {showDots &&
          days.map((d, i) => (
            <circle key={d.key} cx={x(i)} cy={y(d.total)} r={4} fill="var(--color-brand-500)" stroke="#221d15" strokeWidth={2} />
          ))}

        {/* Marcas del mejor y del peor día */}
        {[bestKey, worstKey].map((k) => {
          const i = days.findIndex((d) => d.key === k);
          if (i < 0) return null;
          return (
            <circle
              key={`m-${k}`}
              cx={x(i)}
              cy={y(days[i].total)}
              r={6}
              fill={k === bestKey ? "#34d399" : "#f87171"}
              stroke="#221d15"
              strokeWidth={2}
            />
          );
        })}

        {h && hover !== null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + innerH} stroke="rgba(255,255,255,0.3)" strokeDasharray="4 4" />
            <circle cx={x(hover)} cy={y(h.total)} r={6} fill="var(--color-brand-500)" stroke="#ffffff" strokeWidth={2} />
          </g>
        )}

        {/* Zona sensible más grande que la línea */}
        <rect
          x={pad.left}
          y={pad.top}
          width={innerW}
          height={innerH}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>

      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 rounded-xl bg-night/95 px-3 py-2 ring-1 ring-line"
          style={{
            left: Math.min(Math.max(x(hover) - 80, 0), width - 160),
            width: 160,
          }}
        >
          <p className="caption-4 text-white/60 first-letter:uppercase">{longDate(h.date)}</p>
          <p className="title-3 tabular-nums">{money(h.total)}</p>
          <p className="caption-5 text-white/50">
            {h.orders} {h.orders === 1 ? "pedido" : "pedidos"}
          </p>
        </div>
      )}
    </div>
  );
}

function niceStep(raw: number) {
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}
