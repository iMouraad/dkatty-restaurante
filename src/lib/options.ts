"use client";

import { useCallback, useState } from "react";
import { supabase } from "./supabase";
import { useLiveRefresh } from "./hooks";
import type { MenuOption, OptionGroup, ProductOptionGroup } from "./types";

/** Presas y extras de toda la carta */
export interface OptionsData {
  groups: OptionGroup[];
  options: MenuOption[];
  links: ProductOptionGroup[];
}

export const EMPTY_OPTIONS: OptionsData = { groups: [], options: [], links: [] };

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

/** Qué pide cada grupo, en palabras: "Elige una", "Opcional, hasta 3" */
export function groupRule(g: OptionGroup): string {
  const many = g.max_select === 1 ? "una" : `hasta ${g.max_select}`;
  return g.required ? `Elige ${many}` : `Opcional, ${many}`;
}

/** Carga las presas y extras, y se entera al momento cuando alguien marca una como agotada */
export function useOptions(enabled = true) {
  const [data, setData] = useState<OptionsData>(EMPTY_OPTIONS);
  const load = useCallback(async () => {
    const [g, o, l] = await Promise.all([
      supabase.from("option_groups").select("*").order("sort_order"),
      supabase.from("options").select("*").order("sort_order"),
      supabase.from("product_option_groups").select("*"),
    ]);
    if (g.error || o.error || l.error) return;
    setData({ groups: g.data as OptionGroup[], options: o.data as MenuOption[], links: l.data as ProductOptionGroup[] });
  }, []);
  useLiveRefresh(["options"], load, enabled, 60000);
  return { data, reload: load };
}
