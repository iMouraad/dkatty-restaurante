"use client";

import { useCallback, useState } from "react";
import { supabase } from "./supabase";
import { useLiveRefresh } from "./hooks";
import type { DailyLunch, MenuOption, OptionGroup, Product, ProductOptionGroup } from "./types";

/** Presas y extras de toda la carta, más el almuerzo del día */
export interface OptionsData {
  groups: OptionGroup[];
  options: MenuOption[];
  links: ProductOptionGroup[];
  lunch: DailyLunch | null;
  /** Platos del almuerzo, siempre frescos (el precio cambia al publicar) */
  lunchProducts: Product[];
}

export const EMPTY_OPTIONS: OptionsData = { groups: [], options: [], links: [], lunch: null, lunchProducts: [] };

/** Un grupo con sus opciones, listo para mostrar en un plato */
export type GroupWithOptions = OptionGroup & { options: MenuOption[] };

/** Grupos que lleva un plato, en orden, cada uno con sus opciones */
export function groupsFor(productId: string, data: OptionsData): GroupWithOptions[] {
  return data.links
    .filter((l) => l.product_id === productId)
    .map((l) => ({ link: l, group: data.groups.find((g) => g.id === l.group_id) }))
    .filter((x): x is { link: ProductOptionGroup; group: OptionGroup } => !!x.group)
    .sort((a, b) => a.link.sort_order - b.link.sort_order || a.group.sort_order - b.group.sort_order)
    .map(({ group }) => ({
      ...group,
      options: data.options.filter((o) => o.group_id === group.id).sort((a, b) => a.sort_order - b.sort_order),
    }));
}

export const hasOptions = (productId: string, data: OptionsData) => data.links.some((l) => l.product_id === productId);

/**
 * Si en cada grupo del plato hay una sola opción posible (una sola sopa hoy, por ejemplo),
 * devuelve esas opciones para sumar el plato sin preguntar. Si hay algo que elegir, null.
 */
export function onlyChoice(groups: GroupWithOptions[]): string[] | null {
  const ids: string[] = [];
  for (const g of groups) {
    const left = g.options.filter((o) => o.available);
    if (!g.required || left.length !== 1) return null;
    ids.push(left[0].id);
  }
  return ids;
}

/** Cómo se nombra un grupo junto al plato: la presa por su grupo, la sopa de hoy por lo que hay */
export function groupHint(g: GroupWithOptions): string {
  if (!g.daily) return g.name;
  const left = g.options.filter((o) => o.available).map((o) => o.name);
  return left.length ? left.join(" o ") : `${g.name}: se acabó`;
}

/** Qué pide cada grupo, en palabras: "Elige una", "Opcional, hasta 3" */
export function groupRule(g: OptionGroup): string {
  const many = g.max_select === 1 ? "una" : `hasta ${g.max_select}`;
  return g.required ? `Elige ${many}` : `Opcional, ${many}`;
}

/** Fecha de hoy en Ecuador, AAAA-MM-DD, igual que `local_today()` en la base */
export const localToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());

/** Ya se publicó el almuerzo de hoy */
export const lunchOpen = (data: OptionsData) => !!data.lunch?.served_on && data.lunch.served_on === localToday();

/**
 * La carta con el almuerzo de hoy: si no se ha publicado, sus platos no aparecen;
 * si ya se publicó, aparecen con el precio recién puesto.
 */
export function withLunch(products: Product[], data: OptionsData): Product[] {
  const l = data.lunch;
  const ids = l ? [l.full_product, l.soup_product, l.main_product].filter(Boolean) : [];
  const rest = products.filter((p) => !ids.includes(p.id));
  if (!lunchOpen(data)) return rest;
  return [...data.lunchProducts.filter((p) => p.available), ...rest];
}

/** Carga las presas, los extras y el almuerzo, y se entera al momento cuando algo se acaba o se publica */
export function useOptions(enabled = true) {
  const [data, setData] = useState<OptionsData>(EMPTY_OPTIONS);
  const load = useCallback(async () => {
    const [g, o, l, d] = await Promise.all([
      supabase.from("option_groups").select("*").order("sort_order"),
      supabase.from("options").select("*").order("sort_order"),
      supabase.from("product_option_groups").select("*"),
      supabase.from("daily_lunch").select("*").maybeSingle<DailyLunch>(),
    ]);
    if (g.error || o.error || l.error) return;
    const lunch = d.data ?? null;
    const ids = lunch ? [lunch.full_product, lunch.soup_product, lunch.main_product].filter((x): x is string => !!x) : [];
    const lp = ids.length ? await supabase.from("products").select("*").in("id", ids).order("sort_order") : null;
    setData({
      groups: g.data as OptionGroup[],
      options: o.data as MenuOption[],
      links: l.data as ProductOptionGroup[],
      lunch,
      lunchProducts: (lp?.data as Product[]) ?? [],
    });
  }, []);
  useLiveRefresh(["options", "daily_lunch"], load, enabled, 60000);
  return { data, reload: load };
}
