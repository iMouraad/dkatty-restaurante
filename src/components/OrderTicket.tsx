"use client";

import { Bag, Minus, Plus, Trash } from "@phosphor-icons/react";
import { money } from "@/lib/format";
import type { Cart, Product } from "@/lib/types";

const TO_GO = ":llevar";

/** Clave del carrito: el id del producto, con ":llevar" si se empaca para llevar. */
export const cartKey = (productId: string, toGo = false) => (toGo ? productId + TO_GO : productId);

export type CartLine = { key: string; product: Product; quantity: number; toGo: boolean };

export function cartLines(cart: Cart, products: Product[]): CartLine[] {
  return Object.entries(cart)
    .filter(([, q]) => q > 0)
    .map(([key, quantity]) => {
      const toGo = key.endsWith(TO_GO);
      const id = toGo ? key.slice(0, -TO_GO.length) : key;
      return { key, product: products.find((p) => p.id === id), quantity, toGo };
    })
    .filter((l): l is CartLine => !!l.product);
}

export function cartTotal(cart: Cart, products: Product[]) {
  return cartLines(cart, products).reduce((s, l) => s + Number(l.product.price) * l.quantity, 0);
}

export function cartCount(cart: Cart) {
  return Object.values(cart).reduce((s, q) => s + q, 0);
}

/** Lo que se manda a la base de datos */
export function cartItems(cart: Cart, products: Product[]) {
  return cartLines(cart, products).map((l) => ({ product_id: l.product.id, quantity: l.quantity, to_go: l.toGo }));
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
}: {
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
  const lines = cartLines(cart, products);
  const total = cartTotal(cart, products);

  if (lines.length === 0) {
    return <p className="body-6 py-8 text-center text-white/60">Toca los platos de la carta para armar el pedido.</p>;
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {lines.map((l) => (
          <li key={l.key} className="rounded-2xl bg-raised p-3 ring-1 ring-line">
            <div className="flex items-start justify-between gap-3">
              <span className="title-3 min-w-0">{l.product.name}</span>
              <span className="body-4 shrink-0 tabular-nums">{money(Number(l.product.price) * l.quantity)}</span>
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
                Para llevar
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
