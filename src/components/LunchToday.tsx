"use client";

import { useState } from "react";
import { BowlSteam, Plus, X } from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { money } from "@/lib/format";
import { groupsFor, lunchOpen, useOptions, type OptionsData } from "@/lib/options";
import { Sheet } from "./carta/Sheet";

type Show = (text: string, kind?: "ok" | "error") => void;

/**
 * Aviso del almuerzo del día, con el botón para publicarlo o cambiarlo.
 * Lo usan la caja y el administrador: quien abre en la mañana escribe la sopa y el segundo.
 */
export function LunchToday({ show }: { show: Show }) {
  const { data, reload } = useOptions();
  const [open, setOpen] = useState(false);
  const l = data.lunch;
  if (!l?.full_product) return null;

  const ready = lunchOpen(data);
  const full = data.lunchProducts.find((p) => p.id === l.full_product);
  const groups = groupsFor(l.full_product, data);
  const names = groups.map((g) => {
    const left = g.options.filter((o) => o.available).map((o) => o.name);
    return left.length ? left.join(" o ") : `${g.name.toLowerCase()} se acabó`;
  });

  return (
    <section
      aria-label="Almuerzo de hoy"
      className={`flex flex-wrap items-center gap-3 rounded-3xl p-4 ring-1 ${ready ? "bg-panel ring-line" : "bg-amber-500/10 ring-amber-300/40"}`}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-raised text-cream ring-1 ring-line">
        <BowlSteam size={22} weight="duotone" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="title-3">Almuerzo de hoy</h2>
        {ready ? (
          <p className="body-6 text-white/70">
            {names.join(" · ")}
            {full && <span className="body-5 ml-2 tabular-nums text-cream">{money(full.price)}</span>}
          </p>
        ) : (
          <p className="body-6 text-amber-200">Todavía no está publicado. Los meseros y la carta no lo ven.</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`min-h-11 px-4 py-2 text-sm lg:min-h-9 ${ready ? "btn-light" : "btn-primary"}`}
      >
        {ready ? "Cambiar" : "Publicar"}
      </button>
      {open && (
        <LunchForm
          data={data}
          onClose={() => setOpen(false)}
          onDone={async (text) => {
            show(text);
            setOpen(false);
            await reload();
          }}
          show={show}
        />
      )}
    </section>
  );
}

function LunchForm({
  data,
  onClose,
  onDone,
  show,
}: {
  data: OptionsData;
  onClose: () => void;
  onDone: (text: string) => void;
  show: Show;
}) {
  const l = data.lunch!;
  const ready = lunchOpen(data);
  // Si ya se publicó hoy se edita lo de hoy; en un día nuevo se empieza en blanco
  const today = (group: string | null) =>
    ready ? data.options.filter((o) => o.group_id === group).sort((a, b) => a.sort_order - b.sort_order).map((o) => o.name) : [];
  const priceOf = (id: string | null) => {
    const p = data.lunchProducts.find((x) => x.id === id);
    return p && Number(p.price) > 0 && (id === l.full_product || p.available) ? Number(p.price).toFixed(2) : "";
  };

  const [soups, setSoups] = useState<string[]>(() => (today(l.soup_group).length ? today(l.soup_group) : [""]));
  const [mains, setMains] = useState<string[]>(() => (today(l.main_group).length ? today(l.main_group) : [""]));
  const [price, setPrice] = useState(() => priceOf(l.full_product));
  const [soupPrice, setSoupPrice] = useState(() => priceOf(l.soup_product));
  const [mainPrice, setMainPrice] = useState(() => priceOf(l.main_product));
  const [saving, setSaving] = useState(false);

  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

  async function publish() {
    const p = num(price);
    if (!soups.some((s) => s.trim())) return show("Escribe la sopa de hoy", "error");
    if (!mains.some((s) => s.trim())) return show("Escribe el segundo de hoy", "error");
    if (p === null || !Number.isFinite(p) || p <= 0) return show("Pon el precio del almuerzo", "error");
    const sp = num(soupPrice);
    const mp = num(mainPrice);
    if ((sp !== null && !Number.isFinite(sp)) || (mp !== null && !Number.isFinite(mp))) return show("Un precio suelto no es válido", "error");
    setSaving(true);
    const { error } = await supabase.rpc("publish_lunch", {
      p_soups: soups,
      p_mains: mains,
      p_price: p,
      p_soup_price: sp,
      p_main_price: mp,
    });
    setSaving(false);
    if (error) return show(errorText(error), "error");
    onDone(ready ? "Almuerzo de hoy actualizado" : "Almuerzo publicado. Ya lo ven los meseros y la carta");
  }

  async function unpublish() {
    if (!confirm("¿Quitar el almuerzo de hoy? Los meseros y la carta dejarán de verlo. Lo ya pedido no cambia.")) return;
    const { error } = await supabase.rpc("unpublish_lunch");
    if (error) return show(errorText(error), "error");
    onDone("Almuerzo de hoy quitado");
  }

  return (
    <Sheet open onClose={onClose} title="Almuerzo de hoy">
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          void publish();
        }}
      >
        <DishList label="Sopa" items={soups} onChange={setSoups} addLabel="Otra sopa" placeholder="Ej: Caldo de bolas" />
        <DishList label="Segundo" items={mains} onChange={setMains} addLabel="Otro segundo" placeholder="Ej: Seco de carne" />

        <fieldset>
          <legend className="title-3">Precios</legend>
          <p className="caption-5 mt-1 text-white/60">Deja vacío el precio suelto si hoy no se vende solo la sopa o solo el segundo.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Price label="Almuerzo" value={price} onChange={setPrice} required />
            <Price label="Solo sopa" value={soupPrice} onChange={setSoupPrice} />
            <Price label="Solo segundo" value={mainPrice} onChange={setMainPrice} />
          </div>
        </fieldset>

        <button type="submit" disabled={saving} className="btn-primary w-full">
          {saving ? "Guardando…" : ready ? "Guardar cambios" : "Publicar almuerzo de hoy"}
        </button>
        {ready && (
          <button
            type="button"
            onClick={() => void unpublish()}
            className="mx-auto block min-h-11 rounded-lg px-3 text-sm text-red-300 hover:bg-red-500/10"
          >
            Quitar el almuerzo de hoy
          </button>
        )}
      </form>
    </Sheet>
  );
}

function DishList({
  label,
  items,
  onChange,
  addLabel,
  placeholder,
}: {
  label: string;
  items: string[];
  onChange: (v: string[]) => void;
  addLabel: string;
  placeholder: string;
}) {
  return (
    <fieldset>
      <legend className="title-3">{label}</legend>
      <div className="mt-2 space-y-2">
        {items.map((v, i) => (
          <div key={i} className="flex gap-2">
            <input
              className="input min-w-0 flex-1"
              value={v}
              maxLength={60}
              placeholder={placeholder}
              // El campo recién agregado recibe el cursor
              autoFocus={i > 0 && i === items.length - 1 && v === ""}
              aria-label={items.length > 1 ? `${label} ${i + 1}` : label}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
            />
            {items.length > 1 && (
              <button
                type="button"
                aria-label={`Quitar ${v || `${label.toLowerCase()} ${i + 1}`}`}
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-white/60 hover:bg-red-500/10 hover:text-red-300"
              >
                <X size={16} weight="bold" aria-hidden />
              </button>
            )}
          </div>
        ))}
      </div>
      {items.length < 6 && (
        <button
          type="button"
          onClick={() => onChange([...items, ""])}
          className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-cream hover:bg-raised"
        >
          <Plus size={16} weight="bold" aria-hidden />
          {addLabel}
        </button>
      )}
    </fieldset>
  );
}

function Price({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <label className="caption-4 block text-white/70">
      {label}
      <span className="relative mt-1 block">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/60">$</span>
        <input
          className="input pl-6 tabular-nums"
          inputMode="decimal"
          aria-label={`Precio ${label.toLowerCase()}`}
          required={required}
          placeholder={required ? "0.00" : "No"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
    </label>
  );
}
