"use client";

import { useState } from "react";
import { ListChecks, Plus, Trash } from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { money } from "@/lib/format";
import { groupRule, type OptionsData } from "@/lib/options";
import type { OptionGroup, Product } from "@/lib/types";
import { Modal } from "@/components/ui";

type GroupDraft = { id?: string; name: string; required: boolean; max_select: number };

/**
 * Presas y extras: grupos que se eligen al pedir un plato ("Presa de pollo", "Extras"),
 * con sus opciones, el recargo de cada una y si todavía hay.
 * A qué platos se aplican se elige en "Editar" de cada plato.
 */
export function OptionGroups({
  data,
  products,
  reload,
  onSaved,
}: {
  data: OptionsData;
  products: Product[];
  reload: () => Promise<void> | void;
  onSaved: (text: string, kind?: "ok" | "error") => void;
}) {
  const [draft, setDraft] = useState<GroupDraft | null>(null);
  const [adding, setAdding] = useState<Record<string, { name: string; price: string }>>({});
  // La sopa y el segundo del día se cambian en "Almuerzo de hoy"
  const groups = data.groups.filter((g) => !g.daily);

  async function run(promise: PromiseLike<{ error: unknown }>, ok: string) {
    const { error } = await promise;
    if (error) onSaved(errorText(error), "error");
    else onSaved(ok);
    await reload();
    return !error;
  }

  async function saveGroup() {
    if (!draft) return;
    const row = { name: draft.name.trim(), required: draft.required, max_select: draft.max_select };
    if (!row.name) return onSaved("Escribe el nombre del grupo", "error");
    const ok = draft.id
      ? await run(supabase.from("option_groups").update(row).eq("id", draft.id), "Grupo actualizado")
      : await run(
          supabase.from("option_groups").insert({ ...row, sort_order: groups.length + 1 }),
          `Grupo "${row.name}" creado. Ahora agrégale opciones y elígelo en los platos que lo llevan`,
        );
    if (ok) setDraft(null);
  }

  async function deleteGroup(g: OptionGroup) {
    const uses = data.links.filter((l) => l.group_id === g.id).length;
    const warn = uses > 0 ? ` Se quitará de ${uses} ${uses === 1 ? "plato" : "platos"}.` : "";
    if (!confirm(`¿Eliminar "${g.name}" con todas sus opciones?${warn} Las ventas pasadas se conservan.`)) return;
    await run(supabase.from("option_groups").delete().eq("id", g.id), "Grupo eliminado");
  }

  async function addOption(g: OptionGroup) {
    const form = adding[g.id] ?? { name: "", price: "" };
    const name = form.name.trim();
    const price = form.price.trim() === "" ? 0 : Number(form.price.replace(",", "."));
    if (!name) return onSaved("Escribe el nombre de la opción", "error");
    if (!Number.isFinite(price) || price < 0 || price > 100) return onSaved("El recargo no es válido", "error");
    const order = data.options.filter((o) => o.group_id === g.id).length + 1;
    const ok = await run(
      supabase.from("options").insert({ group_id: g.id, name, price_delta: Math.round(price * 100) / 100, sort_order: order }),
      `${name} agregada a ${g.name.toLowerCase()}`,
    );
    if (ok) setAdding((a) => ({ ...a, [g.id]: { name: "", price: "" } }));
  }

  return (
    <section className="card p-4" aria-labelledby="presas-extras">
      <div className="flex flex-wrap items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-raised text-cream ring-1 ring-line">
          <ListChecks size={20} weight="bold" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="presas-extras" className="title-2">
            Presas y extras
          </h2>
          <p className="body-6 text-white/60">
            Lo que el mesero elige al pedir, como la presa del seco o &quot;con moro&quot;. Para ponerlo en un plato, abre Editar en ese plato.
          </p>
        </div>
        <button
          type="button"
          className="btn-light min-h-11 px-3 py-2 text-sm lg:min-h-9"
          onClick={() => setDraft({ name: "", required: true, max_select: 1 })}
        >
          <Plus size={16} weight="bold" aria-hidden />
          Nuevo grupo
        </button>
      </div>

      {groups.length === 0 ? (
        <p className="body-6 mt-4 rounded-xl border border-dashed border-line p-4 text-center text-white/60">
          Todavía no hay grupos. Crea uno, por ejemplo &quot;Presa de pollo&quot;.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {groups.map((g) => {
            const opts = data.options.filter((o) => o.group_id === g.id);
            const used = data.links
              .filter((l) => l.group_id === g.id)
              .map((l) => products.find((p) => p.id === l.product_id)?.name)
              .filter(Boolean);
            const form = adding[g.id] ?? { name: "", price: "" };
            return (
              <article key={g.id} className="rounded-2xl bg-raised p-4 ring-1 ring-line">
                <div className="flex flex-wrap items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="title-3">{g.name}</h3>
                    <p className="caption-5 text-white/60">{groupRule(g)}</p>
                  </div>
                  <button
                    type="button"
                    className="min-h-11 rounded-lg px-2 py-1 text-sm hover:bg-line lg:min-h-9"
                    onClick={() => setDraft({ id: g.id, name: g.name, required: g.required, max_select: g.max_select })}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="min-h-11 rounded-lg px-2 py-1 text-sm text-red-300 hover:bg-red-500/10 lg:min-h-9"
                    onClick={() => deleteGroup(g)}
                  >
                    Eliminar
                  </button>
                </div>

                <p className={`caption-4 mt-2 ${used.length ? "text-cream" : "text-amber-200"}`}>
                  {used.length ? `En: ${used.join(", ")}` : "Todavía no está en ningún plato"}
                </p>

                <ul className="mt-3 divide-y divide-line">
                  {opts.map((o) => (
                    <li key={o.id} className="flex items-center gap-2 py-2">
                      <span className={`body-5 min-w-0 flex-1 ${o.available ? "" : "text-white/50 line-through"}`}>{o.name}</span>
                      <span className="caption-4 tabular-nums text-white/60">{Number(o.price_delta) > 0 ? `+${money(o.price_delta)}` : "Sin recargo"}</span>
                      <button
                        type="button"
                        onClick={() =>
                          run(
                            supabase.rpc("set_option_available", { p_option_id: o.id, p_available: !o.available }),
                            o.available ? `${o.name}: se acabó` : `${o.name}: hay de nuevo`,
                          )
                        }
                        className={`min-h-11 rounded-full px-3 py-1 text-xs font-bold lg:min-h-9 ${
                          o.available ? "bg-emerald-500/15 text-emerald-200" : "bg-red-500/15 text-red-200"
                        }`}
                      >
                        {o.available ? "Hay" : "Se acabó"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Eliminar ${o.name}`}
                        onClick={() => {
                          if (confirm(`¿Eliminar "${o.name}"? Las ventas pasadas se conservan.`))
                            void run(supabase.from("options").delete().eq("id", o.id), `${o.name} eliminada`);
                        }}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-white/60 hover:bg-red-500/10 hover:text-red-300 lg:min-h-9 lg:min-w-9"
                      >
                        <Trash size={16} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>

                <form
                  className="mt-3 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void addOption(g);
                  }}
                >
                  <input
                    className="input min-w-0 flex-1"
                    placeholder="Nueva opción"
                    aria-label={`Nueva opción en ${g.name}`}
                    value={form.name}
                    onChange={(e) => setAdding((a) => ({ ...a, [g.id]: { ...form, name: e.target.value } }))}
                  />
                  <input
                    className="input w-24"
                    inputMode="decimal"
                    placeholder="+0.00"
                    aria-label="Recargo en dólares"
                    value={form.price}
                    onChange={(e) => setAdding((a) => ({ ...a, [g.id]: { ...form, price: e.target.value } }))}
                  />
                  <button type="submit" className="btn-light px-3" aria-label={`Agregar opción a ${g.name}`} disabled={!form.name.trim()}>
                    <Plus size={16} weight="bold" aria-hidden />
                  </button>
                </form>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? "Editar grupo" : "Nuevo grupo"}>
        {draft && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveGroup();
            }}
          >
            <label className="block text-sm font-medium">
              Nombre
              <input
                className="input mt-1"
                autoFocus
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Ej: Presa de pollo"
              />
            </label>
            <fieldset>
              <legend className="text-sm font-medium">¿Cuántas se eligen?</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[
                  [1, "Solo una"],
                  [3, "Varias (hasta 3)"],
                ].map(([n, label]) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={draft.max_select === n || (n === 3 && draft.max_select > 1)}
                    onClick={() => setDraft({ ...draft, max_select: n as number })}
                    className={`min-h-11 rounded-xl px-3 py-2 text-sm font-semibold ring-1 ${
                      draft.max_select === n || (n === 3 && draft.max_select > 1) ? "bg-white text-night ring-white" : "bg-raised ring-line"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="flex items-start gap-3 text-sm font-medium">
              <input
                type="checkbox"
                className="mt-0.5 h-5 w-5 accent-brand-500"
                checked={draft.required}
                onChange={(e) => setDraft({ ...draft, required: e.target.checked })}
              />
              <span>
                Es obligatorio
                <span className="caption-5 block font-normal text-white/60">
                  El mesero no puede enviar el plato sin elegir. Úsalo para la presa; déjalo sin marcar para extras como &quot;con moro&quot;.
                </span>
              </span>
            </label>
            <button type="submit" className="btn-primary w-full">
              {draft.id ? "Guardar" : "Crear grupo"}
            </button>
          </form>
        )}
      </Modal>
    </section>
  );
}
