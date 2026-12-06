"use client";

import { ArrowDown, ArrowUp, Camera, Plus } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { errorText, supabase } from "@/lib/supabase";
import { useFlash } from "@/lib/hooks";
import { money } from "@/lib/format";
import type { Category, Product } from "@/lib/types";
import { Flash, Loading, Modal } from "@/components/ui";
import { ProductPhoto } from "@/components/ProductPhoto";
import { removeProductPhoto, uploadProductPhoto } from "@/lib/photos";

type Draft = {
  id?: string;
  name: string;
  description: string;
  ingredients: string;
  price: string;
  category_id: string;
  available: boolean;
  /** Foto actual guardada (null = sin foto o quitada) */
  image_url: string | null;
  /** Foto nueva elegida, todavía sin subir */
  file: File | null;
  preview: string | null;
};

const emptyDraft = (category_id: string): Draft => ({
  name: "",
  description: "",
  ingredients: "",
  price: "",
  category_id,
  available: true,
  image_url: null,
  file: null,
  preview: null,
});

const draftFrom = (p: Product): Draft => ({
  id: p.id,
  name: p.name,
  description: p.description ?? "",
  ingredients: p.ingredients ?? "",
  price: String(p.price),
  category_id: p.category_id,
  available: p.available,
  image_url: p.image_url,
  file: null,
  preview: null,
});

export default function AdminProductos() {
  const { flash, show } = useFlash();
  const [cats, setCats] = useState<Category[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [catOpen, setCatOpen] = useState(false);

  const load = useCallback(async () => {
    const [c, p] = await Promise.all([
      supabase.from("categories").select("*").order("sort_order").order("name"),
      supabase.from("products").select("*").order("sort_order").order("name"),
    ]);
    if (c.error || p.error) {
      show(errorText(c.error ?? p.error), "error");
      return;
    }
    setCats(c.data as Category[]);
    setProducts(p.data as Product[]);
  }, [show]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function run(promise: PromiseLike<{ error: unknown }>, ok: string) {
    const { error } = await promise;
    if (error) show(errorText(error), "error");
    else show(ok);
    await load();
    return !error;
  }

  async function saveProduct() {
    if (!draft) return;
    const price = Number(draft.price.replace(",", "."));
    if (!draft.name.trim()) return show("Escribe el nombre del producto", "error");
    if (!Number.isFinite(price) || price < 0) return show("El precio no es válido", "error");
    if (!draft.category_id) return show("Elige una categoría", "error");
    setSaving(true);
    const before = products.find((x) => x.id === draft.id);
    const row = {
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      ingredients:
        draft.ingredients
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .join(", ") || null,
      price,
      category_id: draft.category_id,
      available: draft.available,
      image_url: draft.image_url,
    };
    try {
      let id = draft.id;
      if (id) {
        const { error } = await supabase.from("products").update(row).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("products").insert(row).select("id").single();
        if (error) throw error;
        id = data.id as string;
      }
      if (draft.file) {
        const url = await uploadProductPhoto(id, draft.file);
        const { error } = await supabase.from("products").update({ image_url: url }).eq("id", id);
        if (error) throw error;
      }
      // Si se cambió o quitó la foto, se borra la anterior para no acumular archivos
      if (before?.image_url && (draft.file || !draft.image_url)) await removeProductPhoto(before.image_url);
      show(draft.id ? "Producto actualizado" : "Producto agregado");
      setDraft(null);
    } catch (err) {
      show(errorText(err), "error");
    }
    setSaving(false);
    await load();
  }

  function pickPhoto(file: File | undefined) {
    if (!draft || !file) return;
    if (!file.type.startsWith("image/")) return show("Elige una imagen (JPG, PNG o WebP)", "error");
    if (draft.preview) URL.revokeObjectURL(draft.preview);
    setDraft({ ...draft, file, preview: URL.createObjectURL(file) });
  }

  async function deleteProduct(p: Product) {
    if (!confirm(`¿Eliminar "${p.name}" de la carta? Las ventas pasadas se conservan.`)) return;
    const ok = await run(supabase.from("products").delete().eq("id", p.id), "Producto eliminado");
    if (ok) await removeProductPhoto(p.image_url);
    setDraft(null);
  }

  async function addCategory() {
    if (!newCat.trim() || !cats) return;
    const ok = await run(
      supabase.from("categories").insert({ name: newCat.trim(), sort_order: cats.length + 1 }),
      "Categoría agregada",
    );
    if (ok) {
      setNewCat("");
      setCatOpen(false);
    }
  }

  async function renameCategory(c: Category) {
    const name = prompt("Nuevo nombre de la categoría", c.name);
    if (!name || !name.trim() || name === c.name) return;
    await run(supabase.from("categories").update({ name: name.trim() }).eq("id", c.id), "Categoría renombrada");
  }

  async function deleteCategory(c: Category) {
    if (products.some((p) => p.category_id === c.id)) {
      show("Primero mueve o elimina los productos de esta categoría", "error");
      return;
    }
    if (!confirm(`¿Eliminar la categoría "${c.name}"?`)) return;
    await run(supabase.from("categories").delete().eq("id", c.id), "Categoría eliminada");
  }

  async function moveCategory(index: number, dir: -1 | 1) {
    if (!cats) return;
    const list = [...cats];
    const j = index + dir;
    if (j < 0 || j >= list.length) return;
    [list[index], list[j]] = [list[j], list[index]];
    setCats(list);
    await Promise.all(list.map((c, i) => supabase.from("categories").update({ sort_order: i + 1 }).eq("id", c.id)));
    await load();
  }

  if (!cats) return <Loading />;

  return (
    <div className="space-y-6">
      <Flash flash={flash} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="heading-5">Carta</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-light" onClick={() => setCatOpen(true)}>
            <Plus size={16} weight="bold" aria-hidden />
            Nueva categoría
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={cats.length === 0}
            onClick={() => setDraft(emptyDraft(cats[0]?.id ?? ""))}
          >
            <Plus size={16} weight="bold" aria-hidden />
            Nuevo producto
          </button>
        </div>
      </div>

      {cats.map((c, idx) => {
        const list = products.filter((p) => p.category_id === c.id);
        return (
          <section key={c.id} className="card p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className={`text-lg font-bold ${c.active ? "" : "text-white/40 line-through"}`}>{c.name}</h2>
              <span className="text-sm text-white/50">{list.length} productos</span>
              <div className="ml-auto flex flex-wrap gap-1 text-sm">
                <button type="button" className="rounded-lg px-2 py-1 hover:bg-raised" onClick={() => moveCategory(idx, -1)} aria-label="Subir">
                  <ArrowUp size={16} weight="bold" aria-hidden />
                </button>
                <button type="button" className="rounded-lg px-2 py-1 hover:bg-raised" onClick={() => moveCategory(idx, 1)} aria-label="Bajar">
                  <ArrowDown size={16} weight="bold" aria-hidden />
                </button>
                <button type="button" className="rounded-lg px-2 py-1 hover:bg-raised" onClick={() => renameCategory(c)}>
                  Renombrar
                </button>
                <button
                  type="button"
                  className="rounded-lg px-2 py-1 hover:bg-raised"
                  onClick={() =>
                    run(
                      supabase.from("categories").update({ active: !c.active }).eq("id", c.id),
                      c.active ? "Categoría oculta de la carta" : "Categoría visible",
                    )
                  }
                >
                  {c.active ? "Ocultar" : "Mostrar"}
                </button>
                <button type="button" className="rounded-lg px-2 py-1 text-red-400 hover:bg-red-500/10" onClick={() => deleteCategory(c)}>
                  Eliminar
                </button>
              </div>
            </div>
            {list.length === 0 ? (
              <p className="text-sm text-white/50">Sin productos.</p>
            ) : (
              <ul className="divide-y divide-line">
                {list.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                    <ProductPhoto product={p} className="h-14 w-14 shrink-0 rounded-xl" emojiSize="text-2xl" />
                    <div className="min-w-0 flex-1">
                      <div className={`font-semibold ${p.available ? "" : "text-white/40"}`}>{p.name}</div>
                      {p.description && <div className="truncate text-sm text-white/50">{p.description}</div>}
                    </div>
                    <div className="font-bold tabular-nums">{money(p.price)}</div>
                    <button
                      type="button"
                      onClick={() =>
                        run(
                          supabase.from("products").update({ available: !p.available }).eq("id", p.id),
                          p.available ? `${p.name}: agotado` : `${p.name}: disponible`,
                        )
                      }
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        p.available ? "bg-emerald-500/15 text-emerald-300" : "bg-raised text-white/70"
                      }`}
                    >
                      {p.available ? "Disponible" : "Agotado"}
                    </button>
                    <button
                      type="button"
                      className="btn-light px-3 py-1.5 text-sm"
                      onClick={() => setDraft(draftFrom(p))}
                    >
                      Editar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <Modal open={catOpen} onClose={() => setCatOpen(false)} title="Nueva categoría">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void addCategory();
          }}
        >
          <label className="caption-1 block text-white/70">
            Nombre
            <input
              className="input mt-2"
              autoFocus
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              placeholder="Ej: Bebidas"
            />
          </label>
          <button type="submit" className="btn-primary w-full" disabled={!newCat.trim()}>
            Agregar categoría
          </button>
        </form>
      </Modal>

      <Modal open={!!draft} onClose={() => !saving && setDraft(null)} title={draft?.id ? "Editar producto" : "Nuevo producto"}>
        {draft && (
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <ProductPhoto
                product={{ name: draft.name || "Producto", image_url: draft.preview ?? draft.image_url }}
                className="h-28 w-28 shrink-0 rounded-2xl"
                emojiSize="text-4xl"
              />
              <div className="flex flex-col gap-2">
                <label className="btn-dark cursor-pointer px-4 py-2 text-sm">
                  <Camera size={16} weight="bold" aria-hidden />
                  {draft.preview || draft.image_url ? "Cambiar foto" : "Subir foto"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      pickPhoto(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {(draft.preview || draft.image_url) && (
                  <button
                    type="button"
                    className="btn-light px-4 py-2 text-sm"
                    onClick={() => {
                      if (draft.preview) URL.revokeObjectURL(draft.preview);
                      setDraft({ ...draft, file: null, preview: null, image_url: null });
                    }}
                  >
                    Quitar foto
                  </button>
                )}
                <span className="text-xs text-white/50">Se ve mejor una foto horizontal del plato servido.</span>
              </div>
            </div>
            <label className="block text-sm font-medium">
              Nombre
              <input className="input mt-1" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <label className="block text-sm font-medium">
              Descripción
              <textarea
                className="input mt-1 resize-none"
                rows={2}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="Ej: Corte de res a la parrilla, jugoso y bien sazonado."
              />
            </label>
            <label className="block text-sm font-medium">
              Ingredientes <span className="font-normal text-white/50">(separados por coma)</span>
              <textarea
                className="input mt-1 resize-none"
                rows={2}
                value={draft.ingredients}
                onChange={(e) => setDraft({ ...draft, ingredients: e.target.value })}
                placeholder="Ej: Carne de res, arroz, menestra, patacones"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Precio ($)
                <input
                  className="input mt-1"
                  inputMode="decimal"
                  value={draft.price}
                  onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                  placeholder="0.00"
                />
              </label>
              <label className="block text-sm font-medium">
                Categoría
                <select
                  className="input mt-1"
                  value={draft.category_id}
                  onChange={(e) => setDraft({ ...draft, category_id: e.target.value })}
                >
                  {cats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="h-5 w-5 accent-brand-500"
                checked={draft.available}
                onChange={(e) => setDraft({ ...draft, available: e.target.checked })}
              />
              Disponible en la carta
            </label>
            <div className="flex gap-2 pt-2">
              {draft.id && (
                <button
                  type="button"
                  className="btn-light text-red-400"
                  disabled={saving}
                  onClick={() => {
                    const p = products.find((x) => x.id === draft.id);
                    if (p) void deleteProduct(p);
                  }}
                >
                  Eliminar
                </button>
              )}
              <button type="button" className="btn-primary flex-1" disabled={saving} onClick={saveProduct}>
                {saving ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
