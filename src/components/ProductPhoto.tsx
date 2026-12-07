"use client";

import {
  BeerBottle,
  Bird,
  BowlFood,
  BowlSteam,
  Bread,
  Cake,
  Coffee,
  Drop,
  Egg,
  Fish,
  Flame,
  ForkKnife,
  Grains,
  IceCream,
  Leaf,
  OrangeSlice,
  Shrimp,
  type Icon,
} from "@phosphor-icons/react";
import { createElement } from "react";
import type { Product } from "@/lib/types";

// Dibujo según el nombre del plato, en el mismo trazo que el resto de íconos (sin emojis)
const ICONS: [RegExp, Icon][] = [
  [/concha|camar[oó]n|marinero|ceviche|marisc/i, Shrimp],
  [/tilapia|pescado|corvina/i, Fish],
  [/huevo|bol[oó]n|tigrillo/i, Egg],
  [/asado|churrasco|carne|lomo|parrill|chuleta|costilla|bistec|ubre|longaniza|chancho/i, Flame],
  [/pollo|alitas|gallina|pato|pechuga/i, Bird],
  [/encebollado|caldo|sopa|locro|sancocho|guatita|encocado/i, BowlSteam],
  [/empanada/i, Bread],
  [/verde|maduro|patac[oó]n/i, Leaf],
  [/arroz|chaulafan|men[eu]stra/i, Grains],
  [/jugo|batido|limonada|naranj/i, OrangeSlice],
  [/agua|cola|gaseosa|soda/i, Drop],
  [/cerveza/i, BeerBottle],
  [/caf[eé]/i, Coffee],
  [/helado/i, IceCream],
  [/flan|torta|pastel|postre/i, Cake],
  [/bandera|almuerzo|seco/i, BowlFood],
];

function iconFor(name: string): Icon {
  return ICONS.find(([re]) => re.test(name))?.[1] ?? ForkKnife;
}

/**
 * Foto del producto. Si todavía no tiene foto, muestra un fondo de madera con un dibujo
 * para que la carta no se vea vacía mientras se suben las fotos reales.
 */
export function ProductPhoto({
  product,
  className = "",
  iconSize = "text-5xl",
  tone = "light",
}: {
  product: Pick<Product, "name" | "image_url">;
  className?: string;
  /** Tamaño del dibujo, como clase de texto (el ícono mide 1em) */
  iconSize?: string;
  tone?: "light" | "dark";
}) {
  if (product.image_url)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- fotos de Supabase Storage, ya optimizadas al subirlas
      <img src={product.image_url} alt={product.name} loading="lazy" className={`object-cover ${className}`} />
    );
  return (
    <div
      className={`flex items-center justify-center ${tone === "dark" ? "bg-raised text-wood" : "bg-cream text-wood"} ${className}`}
      role="img"
      aria-label={`${product.name} (sin foto)`}
    >
      {createElement(iconFor(product.name), { size: "1em", weight: "duotone", className: iconSize, "aria-hidden": true })}
    </div>
  );
}
