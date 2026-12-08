"use client";

import { useEffect, useRef, useState } from "react";
import { BowlSteam, Plus, X } from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { money } from "@/lib/format";
import { groupsFor, lunchOpen, useOptions, type OptionsData } from "@/lib/options";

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
  // "Solo sopa" y "Solo segundo" se activan con un interruptor en vez de dejar un campo vacío
  const [soupAlone, setSoupAlone] = useState(() => priceOf(l.soup_product) !== "");
  const [mainAlone, setMainAlone] = useState(() => priceOf(l.main_product) !== "");
  const [saving, setSaving] = useState(false);

  // Escape cierra, como cualquier ventana
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  const filled = (list: string[]) => list.map((x) => x.trim()).filter(Boolean);

  async function publish() {
    const p = num(price);
    if (!filled(soups).length) return show("Escribe la sopa de hoy", "error");
    if (!filled(mains).length) return show("Escribe el segundo de hoy", "error");
    if (p === null || !Number.isFinite(p) || p <= 0) return show("Pon el precio del almuerzo", "error");
    const sp = soupAlone ? num(soupPrice) : null;
    const mp = mainAlone ? num(mainPrice) : null;
    if (soupAlone && (sp === null || !Number.isFinite(sp) || sp <= 0)) return show("Pon el precio de la sopa sola", "error");
    if (mainAlone && (mp === null || !Number.isFinite(mp) || mp <= 0)) return show("Pon el precio del segundo solo", "error");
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

  const date = new Date().toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" });
  const shownPrice = num(price);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="almuerzo-titulo"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          void publish();
        }}
        className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-deep text-white ring-1 ring-line sm:rounded-3xl"
      >
        {/* Cabecera */}
        <header className="flex items-center gap-3 border-b border-line px-5 py-4 sm:px-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-raised text-cream ring-1 ring-line">
            <BowlSteam size={22} weight="duotone" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="almuerzo-titulo" className="heading-6">
              {ready ? "Cambiar el almuerzo de hoy" : "Publicar el almuerzo de hoy"}
            </h2>
            <p className="caption-5 text-white/50 first-letter:uppercase">{date}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="focus-ring flex h-10 w-10 items-center justify-center rounded-full text-white/60 transition duration-300 ease-soft hover:bg-raised hover:text-white"
          >
            <X size={20} weight="bold" aria-hidden />
          </button>
        </header>

        {/* Contenido */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid gap-4 md:grid-cols-2">
            <DishList label="Sopa" items={soups} onChange={setSoups} addLabel="Agregar otra sopa" placeholder="Ej: Caldo de bolas" />
            <DishList label="Segundo" items={mains} onChange={setMains} addLabel="Agregar otro segundo" placeholder="Ej: Seco de carne" />
          </div>

          <section aria-labelledby="almuerzo-precios" className="rounded-2xl bg-panel p-4 ring-1 ring-line">
            <h3 id="almuerzo-precios" className="title-3">
              Precios
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Price label="Almuerzo completo" hint="Sopa y segundo" value={price} onChange={setPrice} required />
              <Price
                label="Solo la sopa"
                value={soupPrice}
                onChange={setSoupPrice}
                enabled={soupAlone}
                onToggle={setSoupAlone}
              />
              <Price
                label="Solo el segundo"
                value={mainPrice}
                onChange={setMainPrice}
                enabled={mainAlone}
                onToggle={setMainAlone}
              />
            </div>
          </section>

          {/* Así lo verá el mesero y el cliente */}
          <section aria-label="Vista previa" className="rounded-2xl border border-dashed border-line p-4">
            <p className="caption-4 text-white/50">Así lo ven los meseros y la carta</p>
            <div className="mt-2 flex items-start gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="body-6">
                  <span className="text-white/50">Sopa: </span>
                  {filled(soups).join(" o ") || <span className="text-white/30">sin escribir</span>}
                </p>
                <p className="body-6">
                  <span className="text-white/50">Segundo: </span>
                  {filled(mains).join(" o ") || <span className="text-white/30">sin escribir</span>}
                </p>
              </div>
              <p className="heading-6 tabular-nums text-cream">
                {shownPrice && Number.isFinite(shownPrice) && shownPrice > 0 ? money(shownPrice) : "$ —"}
              </p>
            </div>
          </section>
        </div>

        {/* Pie fijo: la acción siempre a la vista */}
        <footer className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          {ready && (
            <button
              type="button"
              onClick={() => void unpublish()}
              className="focus-ring min-h-11 rounded-lg px-3 text-sm text-red-300 transition duration-300 ease-soft hover:bg-red-500/10"
            >
              Quitar el almuerzo
            </button>
          )}
          <div className="ml-auto flex w-full gap-2 sm:w-auto">
            <button type="button" onClick={onClose} className="btn-light flex-1 sm:flex-none">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary flex-[2] sm:flex-none">
              {saving ? "Guardando…" : ready ? "Guardar cambios" : "Publicar almuerzo"}
            </button>
          </div>
        </footer>
      </form>
    </div>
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
    <fieldset className="rounded-2xl bg-panel p-4 ring-1 ring-line">
      <legend className="sr-only">{label}</legend>
      <p className="title-3" aria-hidden>
        {label}
      </p>
      <p className="caption-5 mt-0.5 text-white/50">
        {items.length > 1 ? "El cliente elige una" : "Si hay más de una, agrégala abajo"}
      </p>
      <div className="mt-3 space-y-2">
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
                className="focus-ring flex min-h-11 min-w-11 items-center justify-center rounded-xl text-white/60 transition duration-300 ease-soft hover:bg-red-500/10 hover:text-red-300"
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
          className="focus-ring mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-cream transition duration-300 ease-soft hover:bg-raised"
        >
          <Plus size={16} weight="bold" aria-hidden />
          {addLabel}
        </button>
      )}
    </fieldset>
  );
}

function Price({
  label,
  hint,
  value,
  onChange,
  required,
  enabled = true,
  onToggle,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  enabled?: boolean;
  onToggle?: (on: boolean) => void;
}) {
  return (
    <div>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <span className="caption-1 text-white/80">{label}</span>
        {onToggle && (
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={`Se vende ${label.toLowerCase()}`}
            onClick={() => onToggle(!enabled)}
            className={`focus-ring relative h-6 w-10 shrink-0 rounded-full transition duration-300 ease-soft ${enabled ? "bg-brand-500" : "bg-raised ring-1 ring-line"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform duration-300 ease-soft ${enabled ? "translate-x-4" : ""}`}
            />
          </button>
        )}
      </div>
      {enabled ? (
        <span className="relative mt-1 block">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/60">$</span>
          <input
            className="input pl-6 tabular-nums"
            inputMode="decimal"
            aria-label={`Precio ${label.toLowerCase()}`}
            required={required}
            placeholder="0.00"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        </span>
      ) : (
        <p className="caption-5 mt-1 flex min-h-11 items-center rounded-xl border border-dashed border-line px-3 text-white/40">
          No se vende suelto hoy
        </p>
      )}
      {hint && enabled && <p className="caption-5 mt-1 text-white/40">{hint}</p>}
    </div>
  );
}
