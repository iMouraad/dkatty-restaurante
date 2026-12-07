"use client";

import { Bag, Minus, Plus, Trash } from "@phosphor-icons/react";
import { money } from "@/lib/format";
import type { Cart, MenuOption, Product } from "@/lib/types";

const TO_GO = ":llevar";
const OPTS = "~";

/**
 * Clave del carrito: el id del producto, con "~id1,id2" si lleva presa o extras
 * y ":llevar" si se empaca para llevar. Así un seco con pierna y otro con ala son dos líneas.
 */
/** Las opciones van en el orden del plato (primero la sopa, después el segundo), así la misma elección da la misma clave */
export const cartKey = (productId: string, toGo = false, optionIds: string[] = []) =>
  productId + (optionIds.length ? OPTS + optionIds.join(",") : "") + (toGo ? TO_GO : "");

/** Id del producto de una clave del carrito */
export const productOfKey = (key: string) => key.replace(TO_GO, "").split(OPTS)[0];

export type CartLine = { key: string; product: Product; quantity: number; toGo: boolean; options: MenuOption[] };

export function cartLines(cart: Cart, products: Product[], allOptions: MenuOption[] = []): CartLine[] {
  return Object.entries(cart)
    .filter(([, q]) => q > 0)
    .map(([key, quantity]) => {
      const toGo = key.endsWith(TO_GO);
      const [id, ids = ""] = (toGo ? key.slice(0, -TO_GO.length) : key).split(OPTS);
      const options = ids
        .split(",")
        .filter(Boolean)
        .map((oid) => allOptions.find((o) => o.id === oid))
        .filter((o): o is MenuOption => !!o);
      return { key, product: products.find((p) => p.id === id), quantity, toGo, options };
    })
    .filter((l): l is CartLine => !!l.product);
}

/** Lo elegido en una línea, en palabras: "Pierna · Con moro" */
export const optionsLabel = (options: MenuOption[]) => options.map((o) => o.name).join(" · ");

/** Precio de una unidad: el del plato, más los extras, más la tarrina si es para llevar. */
export const linePrice = (l: CartLine, toGoFee: number) =>
  Number(l.product.price) + l.options.reduce((s, o) => s + Number(o.price_delta), 0) + (l.toGo ? toGoFee : 0);

export function cartTotal(cart: Cart, products: Product[], toGoFee = 0, allOptions: MenuOption[] = []) {
  return cartLines(cart, products, allOptions).reduce((s, l) => s + linePrice(l, toGoFee) * l.quantity, 0);
}

export function cartCount(cart: Cart) {
  return Object.values(cart).reduce((s, q) => s + q, 0);
}

/** Lo que se manda a la base de datos (los precios los calcula la base) */
export function cartItems(cart: Cart, products: Product[], allOptions: MenuOption[] = []) {
  return cartLines(cart, products, allOptions).map((l) => ({
    product_id: l.product.id,
    quantity: l.quantity,
    to_go: l.toGo,
    options: l.options.map((o) => o.id),
  }));
}

/** Resumen del pedido antes de enviarlo a cocina. Cada plato se puede marcar "para llevar". */
export function OrderTicket({
  cart,
  products,
  notes,
  onNotes,
  onChange,
  onToggleToGo,
  onSubmit,
  onClear,
  sending,
  toGoFee,
  allOptions = [],
}: {
  toGoFee: number;
  /** Presas y extras de la carta, para mostrar y sumar lo elegido */
  allOptions?: MenuOption[];
  cart: Cart;
  products: Product[];
  notes: string;
  onNotes: (v: string) => void;
  onChange: (key: string, delta: number) => void;
  onToggleToGo: (line: CartLine) => void;
  onSubmit: () => void;
  onClear: () => void;
  sending: boolean;
}) {
  const lines = cartLines(cart, products, allOptions);
  const total = cartTotal(cart, products, toGoFee, allOptions);

  if (lines.length === 0) {
    return <p className="body-6 py-8 text-center text-white/60">Toca los platos de la carta para armar el pedido.</p>;
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {lines.map((l) => (
          <li key={l.key} className="rounded-2xl bg-raised p-3 ring-1 ring-line">
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <span className="title-3 block">{l.product.name}</span>
                {l.options.length > 0 && <span className="body-5 block text-cream">{optionsLabel(l.options)}</span>}
                {l.toGo && toGoFee > 0 && (
                  <span className="caption-5 text-sky-300">
                    Incluye tarrina de {money(toGoFee)}
                    {l.quantity > 1 ? " cada uno" : ""}
                  </span>
                )}
              </span>
              <span className="body-4 shrink-0 tabular-nums">{money(linePrice(l, toGoFee) * l.quantity)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center rounded-full bg-panel p-1 ring-1 ring-line">
                <button
                  type="button"
                  onClick={() => onChange(l.key, -1)}
                  className="focus-ring flex h-9 w-9 items-center justify-center rounded-full transition duration-300 ease-soft hover:bg-line active:scale-[0.98]"
                  aria-label={l.quantity === 1 ? `Quitar ${l.product.name}` : `Uno menos de ${l.product.name}`}
                >
                  {l.quantity === 1 ? <Trash size={16} weight="bold" aria-hidden /> : <Minus size={16} weight="bold" aria-hidden />}
                </button>
                <span className="body-1 w-8 text-center tabular-nums">{l.quantity}</span>
                <button
                  type="button"
                  onClick={() => onChange(l.key, 1)}
                  className="focus-ring flex h-9 w-9 items-center justify-center rounded-full text-brand-500 transition duration-300 ease-soft hover:bg-line active:scale-[0.98]"
                  aria-label={`Uno más de ${l.product.name}`}
                >
                  <Plus size={16} weight="bold" aria-hidden />
                </button>
              </div>
              <button
                type="button"
                onClick={() => onToggleToGo(l)}
                aria-pressed={l.toGo}
                className={`focus-ring button-sm flex items-center gap-2 rounded-full px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                  l.toGo ? "bg-sky-500 text-night" : "bg-panel text-white/70 ring-1 ring-line hover:text-white"
                }`}
              >
                <Bag size={16} weight={l.toGo ? "fill" : "bold"} aria-hidden />
                Para llevar{toGoFee > 0 ? ` +${money(toGoFee)}` : ""}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <label className="block">
        <span className="caption-1 text-white/70">Indicaciones para cocina (opcional)</span>
        <textarea
          className="body-3 mt-2 w-full resize-none rounded-xl bg-raised px-3 py-2 text-white ring-1 ring-line outline-none placeholder:text-white/40 focus:ring-2 focus:ring-brand-500"
          rows={2}
          maxLength={300}
          placeholder="Ej: carne término medio, sin cebolla"
          value={notes}
          onChange={(e) => onNotes(e.target.value)}
        />
      </label>

      <div className="flex items-center justify-between">
        <span className="title-2 text-white/70">Total de este envío</span>
        <span className="heading-5 tabular-nums">{money(total)}</span>
      </div>
      <button
        type="button"
        onClick={onSubmit}
        disabled={sending}
        className="focus-ring button-lg flex w-full items-center justify-center rounded-2xl bg-brand-500 px-3 py-4 transition duration-300 ease-soft hover:bg-brand-600 active:scale-[0.98] disabled:opacity-60"
      >
        {sending ? "Enviando…" : "Enviar a cocina"}
      </button>
      <button
        type="button"
        onClick={onClear}
        disabled={sending}
        className="focus-ring button-sm w-full rounded-xl py-2 text-white/50 transition duration-300 ease-soft hover:text-white"
      >
        Vaciar pedido
      </button>
    </div>
  );
}
