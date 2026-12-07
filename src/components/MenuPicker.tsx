"use client";

import { useMemo, useState } from "react";
import { Minus, Plus } from "@phosphor-icons/react";
import { money } from "@/lib/format";
import { EMPTY_OPTIONS, groupHint, groupsFor, hasOptions, onlyChoice, type OptionsData } from "@/lib/options";
import type { Cart, Category, Product } from "@/lib/types";
import { ProductPhoto } from "./ProductPhoto";
import { DishSheet } from "./carta/DishSheet";
import { OptionChooser } from "./OptionChooser";
import { cartKey, productOfKey } from "./OrderTicket";

/**
 * Carta del mesero para tomar el pedido: se toca un plato para sumarlo.
 * La foto abre la ficha con los ingredientes, por si el cliente pregunta.
 */
export function MenuPicker({
  categories,
  products,
  cart,
  onChange,
  options = EMPTY_OPTIONS,
}: {
  categories: Category[];
  products: Product[];
  cart: Cart;
  onChange: (key: string, delta: number) => void;
  /** Presas y extras: los platos que los llevan abren una ventana para elegir */
  options?: OptionsData;
}) {
  const visibleCats = useMemo(
    () => categories.filter((c) => c.active && products.some((p) => p.category_id === c.id && p.available)),
    [categories, products],
  );
  const [selected, setSelected] = useState<string | "todo">("todo");
  const [detail, setDetail] = useState<Product | null>(null);
  const [choosing, setChoosing] = useState<{ product: Product; qty: number } | null>(null);

  const shownCats = selected === "todo" ? visibleCats : visibleCats.filter((c) => c.id === selected);
  const keysOf = (id: string) => Object.keys(cart).filter((k) => productOfKey(k) === id && cart[k] > 0);
  const qtyOf = (id: string) => keysOf(id).reduce((s, k) => s + cart[k], 0);
  // Al restar desde la carta se quita lo último que se agregó de ese plato, primero lo de comer aquí
  const remove = (id: string) => {
    const keys = keysOf(id);
    const here = keys.filter((k) => !k.endsWith(":llevar"));
    onChange((here.length ? here : keys).at(-1)!, -1);
  };
  // Un plato con presa o extras pregunta antes de sumarse, salvo que no haya nada que
  // elegir (una sola sopa y un solo segundo hoy): entonces se suma directo
  const add = (p: Product, qty = 1) => {
    if (!hasOptions(p.id, options)) return onChange(cartKey(p.id), qty);
    const only = onlyChoice(groupsFor(p.id, options));
    if (only) onChange(cartKey(p.id, false, only), qty);
    else setChoosing({ product: p, qty });
  };

  return (
    <div>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Categorías">
        <Chip active={selected === "todo"} onClick={() => setSelected("todo")}>
          Todo
        </Chip>
        {visibleCats.map((c) => (
          <Chip key={c.id} active={selected === c.id} onClick={() => setSelected(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>

      <div className="space-y-6">
        {shownCats.map((cat) => (
          <section key={cat.id}>
            <h3 className="caption-3 mb-2 uppercase tracking-widest text-white/50">{cat.name}</h3>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {products
                .filter((p) => p.category_id === cat.id && p.available)
                .map((p) => {
                  const qty = qtyOf(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center gap-3 rounded-2xl bg-panel p-2 ring-1 transition duration-300 ease-soft ${
                        qty > 0 ? "ring-brand-500" : "ring-line"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setDetail(p)}
                        className="focus-ring h-16 w-16 shrink-0 overflow-hidden rounded-lg"
                        aria-label={`Ver foto e ingredientes de ${p.name}`}
                      >
                        <ProductPhoto product={p} tone="dark" className="h-full w-full" iconSize="text-3xl" />
                      </button>
                      <button
                        type="button"
                        onClick={() => add(p)}
                        className="focus-ring min-w-0 flex-1 rounded-lg py-1 text-left"
                        aria-label={`Agregar ${p.name}`}
                      >
                        <span className="title-3 block truncate">{p.name}</span>
                        <span className="body-4 block text-brand-500 tabular-nums">
                          {money(p.price)}
                          {hasOptions(p.id, options) && (
                            <span className="caption-4 ml-2 text-cream">
                              {groupsFor(p.id, options).map(groupHint).join(" · ")}
                            </span>
                          )}
                        </span>
                      </button>
                      {qty > 0 ? (
                        <div className="flex shrink-0 items-center rounded-full bg-raised p-1 ring-1 ring-line">
                          <RoundBtn label={`Uno menos de ${p.name}`} onClick={() => remove(p.id)}>
                            <Minus size={16} weight="bold" aria-hidden />
                          </RoundBtn>
                          <span className="body-1 w-6 text-center tabular-nums">{qty}</span>
                          <RoundBtn label={`Uno más de ${p.name}`} onClick={() => add(p)} accent>
                            <Plus size={16} weight="bold" aria-hidden />
                          </RoundBtn>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => add(p)}
                          aria-label={`Agregar ${p.name}`}
                          className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 transition duration-300 ease-soft hover:bg-brand-600 active:scale-[0.98]"
                        >
                          <Plus size={18} weight="bold" aria-hidden />
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>
        ))}
        {shownCats.length === 0 && <p className="body-6 text-center text-white/60">No hay platos disponibles.</p>}
      </div>

      {detail && (
        <DishSheet
          product={detail}
          onClose={() => setDetail(null)}
          onAdd={(qty) => {
            setDetail(null);
            add(detail, qty);
          }}
        />
      )}

      {choosing && (
        <OptionChooser
          product={choosing.product}
          groups={groupsFor(choosing.product.id, options)}
          initialQty={choosing.qty}
          onClose={() => setChoosing(null)}
          onAdd={(ids, qty) => {
            onChange(cartKey(choosing.product.id, false, ids), qty);
            setChoosing(null);
          }}
        />
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`focus-ring button-sm shrink-0 rounded-full px-4 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
        active ? "bg-white text-night" : "bg-panel text-white/70 ring-1 ring-line hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function RoundBtn({ onClick, children, label, accent = false }: { onClick: () => void; children: React.ReactNode; label: string; accent?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`focus-ring flex h-10 w-10 items-center justify-center rounded-full transition duration-300 ease-soft hover:bg-line active:scale-[0.98] ${
        accent ? "text-brand-500" : ""
      }`}
    >
      {children}
    </button>
  );
}
