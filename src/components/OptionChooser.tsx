"use client";

import { useState } from "react";
import { Check, Minus, Plus } from "@phosphor-icons/react";
import { money } from "@/lib/format";
import { groupRule, type GroupWithOptions } from "@/lib/options";
import type { Product } from "@/lib/types";
import { Sheet } from "./carta/Sheet";

/**
 * Elegir presa y extras antes de sumar un plato al pedido.
 * Lo agotado se ve pero no se puede tocar, para que el mesero se lo diga al cliente.
 */
export function OptionChooser({
  product,
  groups,
  initialQty = 1,
  onClose,
  onAdd,
}: {
  product: Product;
  groups: GroupWithOptions[];
  initialQty?: number;
  onClose: () => void;
  onAdd: (optionIds: string[], qty: number) => void;
}) {
  // Si en un grupo obligatorio queda una sola opción, ya viene marcada
  const [picked, setPicked] = useState<Record<string, string[]>>(() => {
    const start: Record<string, string[]> = {};
    for (const g of groups) {
      const left = g.options.filter((o) => o.available);
      if (g.required && left.length === 1) start[g.id] = [left[0].id];
    }
    return start;
  });
  const [qty, setQty] = useState(initialQty);

  function toggle(g: GroupWithOptions, optionId: string) {
    setPicked((cur) => {
      const now = cur[g.id] ?? [];
      if (now.includes(optionId)) return { ...cur, [g.id]: now.filter((x) => x !== optionId) };
      // Si solo se puede una, la nueva reemplaza a la anterior
      if (g.max_select === 1) return { ...cur, [g.id]: [optionId] };
      if (now.length >= g.max_select) return cur;
      return { ...cur, [g.id]: [...now, optionId] };
    });
  }

  // En el orden del plato, no en el orden en que se tocaron
  const ids = groups.flatMap((g) => g.options.filter((o) => picked[g.id]?.includes(o.id)).map((o) => o.id));
  const extra = groups.flatMap((g) => g.options).filter((o) => ids.includes(o.id)).reduce((s, o) => s + Number(o.price_delta), 0);
  const missing = groups.filter((g) => g.required && !(picked[g.id]?.length));
  const unit = Number(product.price) + extra;

  return (
    <Sheet open onClose={onClose} title={product.name}>
      <div className="space-y-6">
        {groups.map((g) => {
          const soldOut = g.options.every((o) => !o.available);
          return (
            <fieldset key={g.id}>
              <legend className="flex w-full items-baseline justify-between gap-3">
                <span className="title-2">{g.name}</span>
                <span className={`caption-4 ${g.required && !picked[g.id]?.length ? "text-amber-200" : "text-white/60"}`}>{groupRule(g)}</span>
              </legend>
              {soldOut ? (
                <p className="body-6 mt-3 rounded-xl bg-red-500/10 p-3 text-red-200">
                  Se acabó todo en {g.name.toLowerCase()}. Avísale al cliente.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {g.options.map((o) => {
                    const on = picked[g.id]?.includes(o.id) ?? false;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        disabled={!o.available}
                        aria-pressed={on}
                        onClick={() => toggle(g, o.id)}
                        className={`focus-ring flex min-h-14 items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left ring-1 transition duration-300 ease-soft active:scale-[0.98] disabled:cursor-not-allowed ${
                          on
                            ? "bg-brand-500 text-white ring-brand-500"
                            : o.available
                              ? "bg-raised text-white ring-line hover:bg-line"
                              : "bg-panel text-white/50 ring-line"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className={`body-2 block ${o.available ? "" : "line-through"}`}>{o.name}</span>
                          {!o.available ? (
                            <span className="caption-4 block">Se acabó</span>
                          ) : Number(o.price_delta) > 0 ? (
                            <span className={`caption-4 block tabular-nums ${on ? "text-white" : "text-cream"}`}>+{money(o.price_delta)}</span>
                          ) : null}
                        </span>
                        {on && <Check size={18} weight="bold" className="shrink-0" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              )}
            </fieldset>
          );
        })}

        <div className="flex items-center justify-between">
          <span className="title-3 text-white/70">Cantidad</span>
          <div className="flex items-center rounded-full bg-raised p-1 ring-1 ring-line">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Uno menos"
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-full transition duration-300 ease-soft hover:bg-line active:scale-[0.98]"
            >
              <Minus size={18} weight="bold" aria-hidden />
            </button>
            <span className="body-1 w-8 text-center tabular-nums">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(50, q + 1))}
              aria-label="Uno más"
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-full text-brand-500 transition duration-300 ease-soft hover:bg-line active:scale-[0.98]"
            >
              <Plus size={18} weight="bold" aria-hidden />
            </button>
          </div>
        </div>

        <button
          type="button"
          disabled={missing.length > 0}
          onClick={() => onAdd(ids, qty)}
          className="focus-ring button-lg flex w-full items-center justify-between rounded-2xl bg-brand-500 px-4 py-4 transition duration-300 ease-soft hover:bg-brand-600 active:scale-[0.98] disabled:bg-raised disabled:text-white/60"
        >
          <span>{missing.length > 0 ? `Falta elegir ${missing[0].name.toLowerCase()}` : "Agregar al pedido"}</span>
          <span className="tabular-nums">{money(unit * qty)}</span>
        </button>
      </div>
    </Sheet>
  );
}
