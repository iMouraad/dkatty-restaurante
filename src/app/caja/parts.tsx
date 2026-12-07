"use client";

import type { ReactNode } from "react";
import { Minus, Plus } from "@phosphor-icons/react";

/** Trabajamos en centavos para que las sumas de dinero no fallen por decimales */
export const toCents = (n: number | string | null | undefined) =>
  Math.round(Number(n ?? 0) * 100);
export const fromCents = (c: number) => c / 100;
export const usd = (c: number) => `$${(c / 100).toFixed(2)}`;

/** Lee lo que escribe la cajera: acepta coma o punto. Devuelve centavos o null. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(",", ".").replace(/[^0-9.]/g, "");
  if (!clean || clean === ".") return null;
  const n = Number(clean);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** Billetes con los que probablemente paga el cliente, por encima del monto */
export function likelyBills(cents: number): number[] {
  const out = new Set<number>();
  for (const step of [100, 500, 1000, 2000, 5000, 10000]) {
    const up = Math.ceil(cents / step) * step;
    if (up > cents) out.add(up);
  }
  return [...out].sort((a, b) => a - b).slice(0, 4);
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  label: string;
}) {
  return (
    <div
      className="flex rounded-full bg-raised p-1"
      role="tablist"
      aria-label={label}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`focus-ring button-sm flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
              active ? "bg-white text-night" : "text-white/60 hover:text-white"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function MoneyInput({
  value,
  onChange,
  label,
  autoFocus,
  big = false,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  autoFocus?: boolean;
  big?: boolean;
}) {
  return (
    <label className="block">
      <span className="caption-1 text-white/70">{label}</span>
      <span className="mt-2 flex items-center gap-2 rounded-xl bg-raised px-4 focus-within:ring-2 focus-within:ring-brand-500">
        <span className={`${big ? "heading-5" : "title-2"} text-white/60`}>
          $
        </span>
        <input
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder="0.00"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ""))}
          className={`${big ? "heading-5 py-3" : "title-2 py-2"} w-full min-w-0 bg-transparent tabular-nums text-white outline-none placeholder:text-white/20`}
        />
      </span>
    </label>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  return (
    <div className="flex shrink-0 items-center rounded-full bg-raised p-1 ring-1 ring-line">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={`Uno menos: ${label}`}
        className="focus-ring flex h-9 w-9 items-center justify-center rounded-full transition duration-300 ease-soft hover:bg-line active:scale-[0.98] disabled:opacity-30"
      >
        <Minus size={16} weight="bold" aria-hidden />
      </button>
      <span className="body-1 w-8 text-center tabular-nums">{value}</span>
      <button
        type="button"
        onClick={() =>
          onChange(max === undefined ? value + 1 : Math.min(max, value + 1))
        }
        disabled={max !== undefined && value >= max}
        aria-label={`Uno más: ${label}`}
        className="focus-ring flex h-9 w-9 items-center justify-center rounded-full text-brand-500 transition duration-300 ease-soft hover:bg-line active:scale-[0.98] disabled:opacity-30"
      >
        <Plus size={16} weight="bold" aria-hidden />
      </button>
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  tone = "white",
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: "white" | "brand" | "red";
}) {
  const color =
    tone === "brand"
      ? "bg-brand-500 hover:bg-brand-600"
      : tone === "red"
        ? "bg-red-500 hover:bg-red-600"
        : "bg-white text-night hover:bg-white/90";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`focus-ring button-lg flex w-full items-center justify-center gap-2 rounded-2xl px-3 py-4 transition duration-300 ease-soft active:scale-[0.98] disabled:opacity-40 ${color}`}
    >
      {children}
    </button>
  );
}
