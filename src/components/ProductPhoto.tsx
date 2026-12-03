"use client";

import type { Product } from "@/lib/types";

const EMOJI: [RegExp, string][] = [
  [/concha/i, "🦪"],
  [/camar[oó]n|marinero|ceviche|marisc/i, "🍤"],
  [/tilapia|pescado|corvina/i, "🐟"],
  [/huevo|bol[oó]n|tigrillo/i, "🍳"],
  [/asado|churrasco|carne|lomo|parrill|chuleta|costilla|bistec|ubre|longaniza|chancho/i, "🥩"],
  [/pollo|alitas|gallina|pato|pechuga/i, "🍗"],
  [/encebollado|caldo|sopa|locro|sancocho|guatita|encocado|bandera/i, "🍲"],
  [/empanada/i, "🥟"],
  [/bol[oó]n|verde|maduro|patac[oó]n/i, "🍌"],
  [/arroz|chaulafan|men[eu]stra/i, "🍛"],
  [/cola|gaseosa|soda/i, "🥤"],
  [/jugo|batido|limonada/i, "🧃"],
  [/agua/i, "💧"],
  [/cerveza/i, "🍺"],
  [/caf[eé]/i, "☕"],
  [/flan/i, "🍮"],
  [/helado/i, "🍨"],
  [/torta|pastel|postre/i, "🍰"],
];

function emojiFor(name: string) {
  return EMOJI.find(([re]) => re.test(name))?.[1] ?? "🍽️";
}

/**
 * Foto del producto. Si todavía no tiene foto, muestra un fondo de color con un dibujo
 * para que la carta no se vea vacía mientras se suben las fotos reales.
 */
export function ProductPhoto({
  product,
  className = "",
  emojiSize = "text-5xl",
  tone = "light",
}: {
  product: Pick<Product, "name" | "image_url">;
  className?: string;
  emojiSize?: string;
  tone?: "light" | "dark";
}) {
  if (product.image_url)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- fotos de Supabase Storage, ya optimizadas al subirlas
      <img src={product.image_url} alt={product.name} loading="lazy" className={`object-cover ${className}`} />
    );
  return (
    <div
      className={`flex items-center justify-center ${tone === "dark" ? "bg-raised" : "bg-brand-100"} ${className}`}
      role="img"
      aria-label={`${product.name} (sin foto)`}
    >
      <span className={`${emojiSize} drop-shadow-sm`} aria-hidden>
        {emojiFor(product.name)}
      </span>
    </div>
  );
}
