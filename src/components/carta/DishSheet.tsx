"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Minus, Plus } from "@phosphor-icons/react";
import { money } from "@/lib/format";
import { ingredientList } from "@/lib/photos";
import type { Product } from "@/lib/types";
import { ProductPhoto } from "@/components/ProductPhoto";

/**
 * Ficha del plato a pantalla completa: foto grande, precio, descripción e ingredientes.
 * Si recibe `onAdd`, abajo aparece el selector de cantidad y "Agregar".
 */
export function DishSheet({
  product: p,
  onClose,
  onAdd,
}: {
  product: Product;
  onClose: () => void;
  onAdd?: (qty: number) => void;
}) {
  const [qty, setQty] = useState(1);
  const [more, setMore] = useState(false);
  const ingredients = ingredientList(p.ingredients);
  const longText = (p.description?.length ?? 0) > 110;

  // Evita que la página de atrás se desplace mientras la ficha está abierta
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/70" onClick={onClose}>
      <div
        className="animate-fade-up relative flex h-full w-full max-w-lg flex-col overflow-hidden bg-night text-white"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={p.name}
      >
        <div className="flex-1 overflow-y-auto">
          <div className="relative">
            <ProductPhoto product={p} tone="dark" className="aspect-square max-h-[460px] w-full" emojiSize="text-9xl" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Volver a la carta"
              className="focus-ring absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 backdrop-blur transition duration-300 ease-soft hover:bg-black/70 active:scale-[0.98]"
            >
              <ArrowLeft size={20} weight="bold" aria-hidden />
            </button>
            <span className="title-2 absolute bottom-4 left-4 rounded-full bg-brand-500 px-3 py-1 tabular-nums">{money(p.price)}</span>
          </div>

          <div className="space-y-6 px-4 pb-8 pt-4">
            <h2 className="heading-4">{p.name}</h2>
            {p.description && (
              <p className="body-3 text-white/70">
                <span className={more || !longText ? "" : "line-clamp-3"}>{p.description}</span>
                {longText && (
                  <button
                    type="button"
                    onClick={() => setMore(!more)}
                    className="focus-ring body-1 ml-1 rounded text-brand-500 transition-colors duration-300 ease-soft hover:text-brand-600"
                  >
                    {more ? "Ver menos" : "Ver más"}
                  </button>
                )}
              </p>
            )}
            {ingredients.length > 0 && (
              <div>
                <h3 className="caption-3 mb-2 uppercase tracking-widest text-white/50">Ingredientes</h3>
                <ul className="flex flex-wrap gap-2">
                  {ingredients.map((i) => (
                    <li key={i} className="body-6 rounded-full bg-raised px-3 py-1 text-white/80 ring-1 ring-line">
                      {i}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {onAdd && (
          <div className="flex items-center gap-3 bg-deep p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center rounded-full bg-raised p-1 ring-1 ring-line">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="focus-ring flex h-10 w-10 items-center justify-center rounded-full transition duration-300 ease-soft hover:bg-line active:scale-[0.98] disabled:opacity-30"
                disabled={qty <= 1}
                aria-label="Uno menos"
              >
                <Minus size={16} weight="bold" aria-hidden />
              </button>
              <span className="body-1 w-8 text-center tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(20, q + 1))}
                className="focus-ring flex h-10 w-10 items-center justify-center rounded-full text-brand-500 transition duration-300 ease-soft hover:bg-line active:scale-[0.98]"
                aria-label="Uno más"
              >
                <Plus size={16} weight="bold" aria-hidden />
              </button>
            </div>
            <button
              type="button"
              onClick={() => onAdd(qty)}
              className="focus-ring button-md flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-brand-500 px-3 py-2 transition duration-300 ease-soft hover:bg-brand-600 active:scale-[0.98]"
            >
              <Plus size={16} weight="bold" aria-hidden />
              Agregar <span className="tabular-nums">· {money(Number(p.price) * qty)}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
