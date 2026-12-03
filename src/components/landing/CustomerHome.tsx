"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BellRinging,
  CheckCircle,
  ForkKnife,
  HandWaving,
  PersonSimpleWalk,
  Receipt,
} from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { money } from "@/lib/format";
import type { CallType, Category, Product } from "@/lib/types";
import { ProductPhoto } from "@/components/ProductPhoto";
import { DishSheet } from "@/components/carta/DishSheet";
import { Sheet } from "@/components/carta/Sheet";

export type TableInfo = { token: string; number: number };

/**
 * Carta del cliente, pensada para celular. Solo para mirar: el cliente elige qué quiere
 * y llama al mesero con el timbre, que es quien toma el pedido.
 * Inicio: tarjetas grandes por tipo de comida (Almuerzos, Asados...). Al tocar una se abren sus platos.
 * Si llega por el QR (`table`), el timbre avisa al mesero con el número de mesa.
 */
export function CustomerHome({ table }: { table?: TableInfo }) {
  const [data, setData] = useState<{ categories: Category[]; products: Product[] } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [openCat, setOpenCat] = useState<Category | null>(null);
  const [detail, setDetail] = useState<Product | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [pendingCalls, setPendingCalls] = useState<CallType[]>([]);
  const [comingCalls, setComingCalls] = useState<CallType[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);

  async function load() {
    setFailed(false);
    const [c, p] = await Promise.all([
      supabase.from("categories").select("*").eq("active", true).order("sort_order"),
      supabase.from("products").select("*").eq("available", true).order("sort_order"),
    ]);
    if (c.error || p.error) {
      setFailed(true);
      return;
    }
    setData({ categories: (c.data as Category[]) ?? [], products: (p.data as Product[]) ?? [] });
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const token = table?.token;
  // Revisa el estado del llamado: avisado (sin atender), en camino (el mesero lo tomó hace
  // menos de 1 minuto) o nada. Un aviso sin atender en 10 minutos vence y se puede volver a llamar.
  const loadCalls = useCallback(async () => {
    if (!token) return;
    const { data, error } = await supabase.rpc("get_table_orders", { p_token: token });
    if (error) return;
    const d = data as { pending_calls: CallType[]; coming_calls: CallType[] };
    setPendingCalls(d.pending_calls);
    setComingCalls(d.coming_calls ?? []);
  }, [token]);

  useEffect(() => {
    if (!token) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCalls();
    const t = setInterval(loadCalls, 3000);
    return () => clearInterval(t);
  }, [token, loadCalls]);

  async function callWaiter(type: CallType) {
    if (!token) return;
    setHelpOpen(false);
    const { error } = await supabase.rpc("call_waiter", { p_token: token, p_type: type });
    if (error) {
      setToast(`No se pudo avisar al mesero. ${errorText(error)}`);
      return;
    }
    setPendingCalls((c) => [...c, type]);
    setComingCalls((c) => c.filter((x) => x !== type));
    setToast(type === "cuenta" ? "El mesero te traerá la cuenta" : "El mesero ya viene a tu mesa");
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // El botón "atrás" del celular cierra la lista de platos en vez de salir de la carta
  useEffect(() => {
    const onPop = () => setOpenCat(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openCategory = (c: Category) => {
    history.pushState({ categoria: c.id }, "");
    setOpenCat(c);
  };
  const closeCategory = () => history.back();

  const products = useMemo(() => data?.products ?? [], [data]);
  const cats = useMemo(
    () => (data?.categories ?? []).filter((c) => products.some((p) => p.category_id === c.id)),
    [data, products],
  );

  const currentId = selected ?? cats[0]?.id;
  const waitingWaiter = pendingCalls.includes("atencion");
  const waitingBill = pendingCalls.includes("cuenta");
  const coming = comingCalls.length > 0 && !waitingWaiter && !waitingBill;
  const waiting = waitingWaiter || waitingBill;
  const bellLabel = waiting ? "Mesero avisado" : coming ? "Mesero en camino" : "Llamar mesero";

  // Cuando el mesero toca "Voy en camino", el cliente ve un aviso corto
  const wasComing = useRef(false);
  useEffect(() => {
    if (coming && !wasComing.current) setToast("El mesero va en camino a tu mesa");
    wasComing.current = coming;
  }, [coming]);

  return (
    <div className="client-app flex min-h-dvh flex-1 flex-col overflow-x-clip bg-night text-white">
      <a
        href="#tipos"
        className="focus-ring button-sm sr-only rounded-full bg-brand-500 px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
      >
        Saltar a la carta
      </a>

      {/* Cabecera */}
      <header className="sticky top-0 z-20 bg-night/95 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex w-fit items-center gap-3 rounded-full bg-deep/70 p-1 pl-4 ring-1 ring-white/10">
          <span className="heading-6 text-brand-500">D’Katty</span>
          <span className="caption-3 rounded-full bg-brand-500/15 px-3 py-2 text-brand-500 ring-1 ring-brand-500/40">
            {table ? `Mesa ${table.number}` : "Carta"}
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col pb-24">
        <div className="px-4 pt-2 text-center">
          <h1 className="heading-4 text-hero">¿Qué se te antoja hoy?</h1>
          <p className="body-6 mt-1 text-white/60">Desliza para ver más y toca una opción para ver sus platos.</p>
        </div>

        {failed ? (
          <div className="mx-4 mt-6 rounded-2xl bg-panel p-8 text-center ring-1 ring-line">
            <p className="title-2">No pudimos cargar la carta.</p>
            <p className="body-6 mt-2 text-white/60">Revisa tu conexión a internet y vuelve a intentarlo.</p>
            <button
              type="button"
              onClick={() => void load()}
              className="focus-ring button-md mt-4 rounded-full bg-brand-500 px-3 py-2 transition duration-300 ease-soft hover:bg-brand-600 active:scale-[0.98]"
            >
              Reintentar
            </button>
          </div>
        ) : !data ? (
          <div aria-label="Cargando la carta" className="mt-6 flex gap-3 overflow-hidden px-[10%]">
            {[0, 1].map((i) => (
              <div key={i} className="w-full shrink-0 rounded-3xl bg-panel p-2 ring-1 ring-line">
                <div className="h-[46dvh] min-h-64 animate-pulse rounded-2xl bg-raised" />
                <div className="m-3 h-6 w-1/2 animate-pulse rounded bg-raised" />
                <div className="m-3 h-4 w-1/3 animate-pulse rounded bg-raised" />
              </div>
            ))}
          </div>
        ) : cats.length === 0 ? (
          <div className="mx-4 mt-6 rounded-2xl bg-panel p-8 text-center ring-1 ring-line">
            <ForkKnife size={32} className="mx-auto text-brand-500" aria-hidden />
            <p className="title-2 mt-3">La carta se está actualizando.</p>
            <p className="body-6 mt-2 text-white/60">Pide ayuda al mesero mientras tanto.</p>
          </div>
        ) : (
          <CategoryCarousel
            cats={cats}
            products={products}
            currentId={currentId}
            onChange={setSelected}
            onOpen={openCategory}
          />
        )}
      </main>

      {/* Platos del tipo elegido, a pantalla completa */}
      {openCat && (
        <CategoryView
          category={openCat}
          dishes={products.filter((p) => p.category_id === openCat.id)}
          onBack={closeCategory}
          onOpenDish={setDetail}
        />
      )}

      {/* Timbre del mesero, al centro abajo (solo con mesa) */}
      {table && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className={`focus-ring button-md pointer-events-auto flex items-center gap-2 rounded-full py-2 pl-2 pr-4 ring-4 ring-night transition duration-300 ease-soft active:scale-[0.98] ${
              waiting || coming ? "bg-emerald-500" : "bg-brand-500 hover:bg-brand-600"
            }`}
            aria-label="Llamar al mesero o pedir la cuenta"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
              {coming ? (
                <PersonSimpleWalk size={24} weight="fill" aria-hidden />
              ) : (
                <BellRinging size={24} weight="fill" aria-hidden className={waiting ? "" : "animate-ring"} />
              )}
            </span>
            {bellLabel}
          </button>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex justify-center px-4" role="status">
          <div className="body-5 flex items-center gap-2 rounded-full bg-raised px-4 py-2 ring-1 ring-line">
            <CheckCircle size={18} weight="fill" className="text-emerald-400" aria-hidden />
            {toast}
          </div>
        </div>
      )}

      {detail && <DishSheet product={detail} onClose={() => setDetail(null)} />}

      {table && (
        <Sheet open={helpOpen} onClose={() => setHelpOpen(false)} title="¿Qué necesitas?">
          <div className="grid gap-2">
            <HelpOption
              icon={HandWaving}
              title={waitingWaiter ? "El mesero ya viene" : "Llamar mesero"}
              text={`Para hacer tu pedido o lo que necesites en la mesa ${table.number}`}
              disabled={waitingWaiter}
              onClick={() => void callWaiter("atencion")}
            />
            <HelpOption
              icon={Receipt}
              title={waitingBill ? "Cuenta pedida" : "Pedir la cuenta"}
              text="El mesero te trae el total de la mesa"
              disabled={waitingBill}
              onClick={() => void callWaiter("cuenta")}
            />
          </div>
        </Sheet>
      )}
    </div>
  );
}

/**
 * Carrusel de tipos de comida con tarjetas grandes y centradas.
 * Se desliza con el dedo; tocar una tarjeta abre sus platos.
 */
function CategoryCarousel({
  cats,
  products,
  currentId,
  onChange,
  onOpen,
}: {
  cats: Category[];
  products: Product[];
  currentId?: string;
  onChange: (id: string) => void;
  onOpen: (c: Category) => void;
}) {
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = track.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) onChange((e.target as HTMLElement).dataset.id!);
      },
      { root, threshold: 0.75 },
    );
    root.querySelectorAll("[data-id]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [cats, onChange]);

  const goTo = (id: string) => {
    onChange(id);
    track.current?.querySelector(`[data-id="${id}"]`)?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      inline: "center",
      block: "nearest",
    });
  };

  return (
    <section id="tipos" aria-label="Tipos de comida" className="mt-6 flex flex-1 flex-col justify-center">
      {/* El relleno de 10% a cada lado deja la primera y la última tarjeta también al centro */}
      <div
        ref={track}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-[10%] py-2"
      >
        {cats.map((c) => {
          const list = products.filter((p) => p.category_id === c.id);
          const cover = list.find((p) => p.image_url) ?? list[0];
          const active = c.id === currentId;
          return (
            <button
              key={c.id}
              type="button"
              data-id={c.id}
              onClick={() => onOpen(c)}
              aria-label={`${c.name}, ${list.length} ${list.length === 1 ? "plato" : "platos"}. Ver platos`}
              className={`focus-ring w-full shrink-0 snap-center snap-always rounded-3xl bg-panel p-2 text-left ring-1 transition duration-500 ease-soft active:scale-[0.98] ${
                active ? "ring-brand-500" : "scale-95 opacity-50 ring-line"
              }`}
            >
              <ProductPhoto product={cover} tone="dark" className="h-[46dvh] min-h-64 w-full rounded-2xl" emojiSize="text-9xl" />
              <span className="flex items-center justify-between gap-3 px-2 pb-2 pt-4">
                <span>
                  <span className="heading-5 block">{c.name}</span>
                  <span className="caption-2 text-white/50">
                    {list.length} {list.length === 1 ? "plato" : "platos"}
                  </span>
                </span>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-500">
                  <ArrowRight size={20} weight="bold" aria-hidden />
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Puntos del carrusel */}
      <div className="mt-4 flex justify-center gap-1">
        {cats.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => goTo(c.id)}
            className="focus-ring group flex h-6 w-6 items-center justify-center rounded-full"
            aria-label={`Ir a ${c.name}`}
          >
            <span
              className={`block h-2 w-2 rounded-full transition duration-500 ease-soft ${
                c.id === currentId ? "scale-150 bg-brand-500" : "bg-white/25 group-hover:bg-white/50"
              }`}
            />
          </button>
        ))}
      </div>
    </section>
  );
}

/** Pantalla con los platos de un tipo de comida. */
function CategoryView({
  category,
  dishes,
  onBack,
  onOpenDish,
}: {
  category: Category;
  dishes: Product[];
  onBack: () => void;
  onOpenDish: (p: Product) => void;
}) {
  return (
    <div className="animate-fade-up fixed inset-0 z-30 overflow-y-auto overscroll-contain bg-night" role="dialog" aria-modal="true" aria-label={category.name}>
      <div className="sticky top-0 z-10 bg-night/95 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a la carta"
            className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised ring-1 ring-line transition duration-300 ease-soft hover:bg-line active:scale-[0.98]"
          >
            <ArrowLeft size={20} weight="bold" aria-hidden />
          </button>
          <div className="min-w-0">
            <h2 className="heading-5 truncate">{category.name}</h2>
            <p className="caption-2 text-white/50">
              {dishes.length} {dishes.length === 1 ? "plato" : "platos"} · toca uno para verlo en grande
            </p>
          </div>
        </div>
      </div>
      <ul className="mx-auto max-w-lg space-y-3 px-4 pb-24 pt-2">
        {dishes.map((p) => (
          <li key={p.id}>
            <DishRow product={p} onOpen={() => onOpenDish(p)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Plato en la lista: foto, nombre, descripción corta y precio. Al tocarlo se abre en grande. */
function DishRow({ product: p, onOpen }: { product: Product; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="focus-ring flex w-full gap-3 rounded-2xl bg-panel p-2 text-left ring-1 ring-line transition duration-300 ease-soft hover:ring-white/20 active:scale-[0.98]"
      aria-label={`Ver detalle de ${p.name}, ${money(p.price)}`}
    >
      <ProductPhoto product={p} tone="dark" className="h-24 w-24 shrink-0 rounded-lg" emojiSize="text-4xl" />
      <span className="flex min-w-0 flex-1 flex-col py-1 pr-1">
        <span className="title-3">{p.name}</span>
        {p.description && <span className="caption-2 mt-1 line-clamp-2 text-white/60">{p.description}</span>}
        <span className="title-2 mt-auto pt-2 tabular-nums">{money(p.price)}</span>
      </span>
    </button>
  );
}

function HelpOption({
  icon: Icon,
  title,
  text,
  disabled,
  onClick,
}: {
  icon: typeof HandWaving;
  title: string;
  text: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="focus-ring flex items-center gap-4 rounded-2xl bg-raised p-4 text-left ring-1 ring-line transition duration-300 ease-soft hover:bg-line active:scale-[0.98] disabled:opacity-60"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-500/15 text-brand-500">
        <Icon size={24} weight="duotone" aria-hidden />
      </span>
      <span>
        <span className="title-2 block">{title}</span>
        <span className="body-6 text-white/60">{text}</span>
      </span>
    </button>
  );
}
