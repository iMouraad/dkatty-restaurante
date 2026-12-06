"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BellRinging,
  CaretLeft,
  CaretRight,
  CheckCircle,
  ForkKnife,
  HandWaving,
  Leaf,
  PersonSimpleWalk,
  Receipt,
} from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { money } from "@/lib/format";
import type { CallType, Category, Product } from "@/lib/types";
import { ProductPhoto } from "@/components/ProductPhoto";
import { Sheet } from "@/components/carta/Sheet";

/** Foto del local. Cambiar por la foto de la fachada cuando llegue. */
const BACKGROUND = "/fondo-local.webp";

export type TableInfo = { token: string; number: number };

/**
 * Carta del cliente, pensada para celular. Solo para mirar: el cliente elige qué quiere
 * y llama al mesero con el timbre, que es quien toma el pedido.
 *
 * Tres pasos, como pasar las hojas de una carta de verdad:
 * 1. Bienvenida con el logo. Se desliza a la derecha para ver la carta.
 * 2. Los tipos de comida (Desayunos, Platos a la carta, Mariscos...).
 * 3. Al tocar uno, sus platos en un carrusel: foto grande, qué lleva y el precio.
 */
export function CustomerHome({ table }: { table?: TableInfo }) {
  const [data, setData] = useState<{ categories: Category[]; products: Product[] } | null>(null);
  const [openCat, setOpenCat] = useState<Category | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [pendingCalls, setPendingCalls] = useState<CallType[]>([]);
  const [comingCalls, setComingCalls] = useState<CallType[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [page, setPage] = useState(0);
  const pager = useRef<HTMLDivElement>(null);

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

  const products = useMemo(() => data?.products ?? [], [data]);
  const cats = useMemo(
    () => (data?.categories ?? []).filter((c) => products.some((p) => p.category_id === c.id)),
    [data, products],
  );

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

  // El botón "atrás" del celular cierra los platos y vuelve a los tipos de comida
  useEffect(() => {
    const onPop = () => setOpenCat(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function openCategory(c: Category) {
    window.history.pushState({ carta: c.id }, "");
    setOpenCat(c);
  }

  function closeCategory() {
    if (window.history.state?.carta) window.history.back();
    else setOpenCat(null);
  }

  function goTo(i: number) {
    const el = pager.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }

  function onPagerScroll() {
    const el = pager.current;
    if (el) setPage(Math.round(el.scrollLeft / el.clientWidth));
  }

  return (
    <div className="client-app fixed inset-0 isolate overflow-hidden bg-night text-white">
      {/* Foto del local de fondo, oscurecida para que se lea la carta */}
      <div aria-hidden className="absolute inset-0 -z-10">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen fija de fondo */}
        <img src={BACKGROUND} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-night/80" />
      </div>

      {/* Bienvenida y tipos de comida: dos hojas que se pasan deslizando */}
      <div
        ref={pager}
        onScroll={onPagerScroll}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
      >
        {/* Hoja 1: bienvenida */}
        <section
          aria-label="Bienvenida"
          className="flex h-full w-full shrink-0 snap-start flex-col items-center justify-center px-6 pb-32 text-center"
        >
          <h1 className="animate-fade-up">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo fijo con transparencia */}
            <img src="/logo-dkatty.png" alt="D’Katty Restaurant" className="w-72 max-w-full" />
          </h1>
          <p className="caption-3 mt-6 flex items-center gap-2 uppercase tracking-widest text-cream/80">
            <Leaf size={14} weight="fill" className="text-wood" aria-hidden />
            {table ? `Bienvenido a la mesa ${table.number}` : "Bienvenido"}
            <Leaf size={14} weight="fill" className="-scale-x-100 text-wood" aria-hidden />
          </p>
          <p className="body-3 mt-3 max-w-xs text-white/70">
            Ponte cómodo y mira nuestra carta. Cuando quieras pedir, llama al mesero desde aquí abajo.
          </p>

          <button
            type="button"
            onClick={() => goTo(1)}
            className="focus-ring group mt-10 flex flex-col items-center gap-3"
            aria-label="Ver la carta"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-cream text-night transition duration-300 ease-soft group-hover:bg-white group-active:scale-[0.98]">
              <ArrowRight size={28} weight="bold" className="animate-nudge" aria-hidden />
            </span>
            <span className="caption-1 text-white/60">Desliza para ver la carta</span>
          </button>
        </section>

        {/* Hoja 2: tipos de comida */}
        <section
          id="carta"
          aria-label="Nuestra carta"
          className="no-scrollbar h-full w-full shrink-0 snap-start overflow-y-auto px-4 pb-32 pt-8"
        >
          <div className="mx-auto max-w-lg">
            <button
              type="button"
              onClick={() => goTo(0)}
              className="focus-ring caption-1 -ml-1 flex items-center gap-1 rounded-full px-1 py-1 text-white/60 transition duration-300 ease-soft hover:text-white"
            >
              <ArrowLeft size={16} aria-hidden />
              Inicio
            </button>
            <h2 className="heading-4 mt-4">Nuestra carta</h2>
            <p className="body-6 mt-1 text-white/60">Toca lo que te provoque para ver sus platos.</p>

            <div className="mt-6">
              {failed ? (
                <div className="py-16 text-center">
                  <p className="title-2">No pudimos cargar la carta.</p>
                  <p className="body-6 mt-2 text-white/50">Revisa tu conexión a internet y vuelve a intentarlo.</p>
                  <button
                    type="button"
                    onClick={() => void load()}
                    className="focus-ring button-md mt-4 rounded-full bg-white px-3 py-2 text-night transition duration-300 ease-soft hover:bg-white/90 active:scale-[0.98]"
                  >
                    Reintentar
                  </button>
                </div>
              ) : !data ? (
                <div aria-label="Cargando la carta" className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-32 animate-pulse rounded-3xl bg-panel" />
                  ))}
                </div>
              ) : cats.length === 0 ? (
                <div className="py-16 text-center">
                  <ForkKnife size={32} className="mx-auto text-white/40" aria-hidden />
                  <p className="title-2 mt-3">La carta se está actualizando.</p>
                  <p className="body-6 mt-2 text-white/50">Pide ayuda al mesero mientras tanto.</p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {cats.map((c) => (
                    <li key={c.id}>
                      <CategoryCard
                        category={c}
                        products={products.filter((p) => p.category_id === c.id)}
                        onOpen={() => openCategory(c)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Puntos de las hojas */}
      {!openCat && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-28 flex justify-center gap-2">
          {[0, 1].map((i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all duration-500 ease-soft ${page === i ? "w-6 bg-cream" : "w-2 bg-white/30"}`}
            />
          ))}
        </div>
      )}

      {/* Hoja 3: platos de un tipo de comida */}
      {openCat && (
        <DishCarousel
          key={openCat.id}
          category={openCat}
          products={products.filter((p) => p.category_id === openCat.id)}
          onBack={closeCategory}
        />
      )}

      {/* Timbre del mesero (solo con mesa) */}
      {table && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className={`focus-ring button-md pointer-events-auto mx-auto flex w-full max-w-lg items-center justify-center gap-2 rounded-full px-3 py-4 shadow-lg shadow-black/40 transition duration-300 ease-soft active:scale-[0.98] ${
              waiting || coming ? "bg-emerald-500" : "bg-brand-500 hover:bg-brand-600"
            }`}
            aria-label="Llamar al mesero o pedir la cuenta"
          >
            {coming ? (
              <PersonSimpleWalk size={20} weight="fill" aria-hidden />
            ) : (
              <BellRinging size={20} weight="fill" aria-hidden />
            )}
            {bellLabel}
          </button>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-6 z-[60] flex justify-center px-4" role="status">
          <div className="body-5 flex items-center gap-2 rounded-full bg-raised px-4 py-2">
            <CheckCircle size={18} weight="fill" className="text-emerald-400" aria-hidden />
            {toast}
          </div>
        </div>
      )}

      {table && (
        <Sheet open={helpOpen} onClose={() => setHelpOpen(false)} title="¿Qué necesitas?">
          <div className="divide-y divide-white/10">
            <HelpOption
              icon={HandWaving}
              title={waitingWaiter ? "El mesero ya viene" : "Llamar mesero"}
              text="Para hacer tu pedido o lo que necesites"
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
 * Tarjeta grande de un tipo de comida. Usa de fondo la foto de uno de sus platos;
 * mientras no haya fotos, muestra los dibujos de sus platos sobre madera.
 */
function CategoryCard({ category, products, onOpen }: { category: Category; products: Product[]; onOpen: () => void }) {
  const cover = products.find((p) => p.image_url);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="focus-ring relative flex min-h-32 w-full items-center gap-3 overflow-hidden rounded-3xl bg-raised p-4 text-left ring-1 ring-wood/30 transition duration-300 ease-soft hover:ring-wood/60 active:scale-[0.98]"
    >
      {cover && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto del plato */}
          <img src={cover.image_url!} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span aria-hidden className="absolute inset-0 bg-night/55" />
        </>
      )}
      <span className="relative min-w-0 flex-1">
        <span className="heading-5 block">{category.name}</span>
        <span className="caption-2 text-cream/70">
          {products.length} {products.length === 1 ? "plato" : "platos"}
        </span>
      </span>
      {!cover && (
        <span aria-hidden className="relative flex shrink-0 -space-x-3">
          {products.slice(0, 2).map((p) => (
            <ProductPhoto
              key={p.id}
              product={{ name: p.name, image_url: null }}
              tone="dark"
              className="h-14 w-14 rounded-full bg-deep ring-2 ring-raised"
              emojiSize="text-3xl"
            />
          ))}
        </span>
      )}
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
        <CaretRight size={18} weight="bold" aria-hidden />
      </span>
    </button>
  );
}

/** Los platos de un tipo de comida, uno por uno, deslizando a los lados. */
function DishCarousel({
  category,
  products,
  onBack,
}: {
  category: Category;
  products: Product[];
  onBack: () => void;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);

  function onScroll() {
    const el = track.current;
    if (!el) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((child, i) => {
      const c = child as HTMLElement;
      const dist = Math.abs(c.offsetLeft + c.offsetWidth / 2 - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    setIndex(best);
  }

  function goTo(i: number) {
    const el = track.current;
    const child = el?.children[i] as HTMLElement | undefined;
    if (!el || !child) return;
    el.scrollTo({ left: child.offsetLeft - (el.clientWidth - child.offsetWidth) / 2, behavior: "smooth" });
  }

  return (
    <section
      aria-label={category.name}
      className="animate-fade-up absolute inset-0 z-30 flex flex-col bg-night/95 pb-28 pt-6 backdrop-blur-xl"
    >
      <header className="mx-auto flex w-full max-w-lg items-center gap-3 px-4">
        <button
          type="button"
          onClick={onBack}
          className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 transition duration-300 ease-soft hover:bg-white/20 active:scale-[0.98]"
          aria-label="Volver a la carta"
        >
          <ArrowLeft size={20} aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="heading-6 truncate">{category.name}</h2>
          <p className="caption-5 tabular-nums text-white/50">
            Plato {index + 1} de {products.length}
          </p>
        </div>
        <div className="hidden gap-2 sm:flex">
          <button
            type="button"
            onClick={() => goTo(Math.max(0, index - 1))}
            disabled={index === 0}
            className="focus-ring flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition duration-300 ease-soft hover:bg-white/20 disabled:opacity-30"
            aria-label="Plato anterior"
          >
            <CaretLeft size={18} weight="bold" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => goTo(Math.min(products.length - 1, index + 1))}
            disabled={index === products.length - 1}
            className="focus-ring flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition duration-300 ease-soft hover:bg-white/20 disabled:opacity-30"
            aria-label="Plato siguiente"
          >
            <CaretRight size={18} weight="bold" aria-hidden />
          </button>
        </div>
      </header>

      <ul
        ref={track}
        onScroll={onScroll}
        className="no-scrollbar mx-auto mt-4 flex w-full max-w-lg flex-1 snap-x snap-mandatory items-center gap-3 overflow-x-auto px-[7.5%]"
      >
        {products.map((p) => (
          <li key={p.id} className="w-[85%] shrink-0 snap-center">
            <DishCard product={p} />
          </li>
        ))}
      </ul>

      {/* Puntos: en qué plato va */}
      {products.length > 1 && (
        <div aria-hidden className="mt-4 flex justify-center gap-1.5">
          {products.map((p, i) => (
            <span
              key={p.id}
              className={`h-1.5 rounded-full transition-all duration-500 ease-soft ${i === index ? "w-5 bg-cream" : "w-1.5 bg-white/25"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** Un plato: foto grande, el precio en un círculo rojo, el nombre y qué lleva. */
function DishCard({ product: p }: { product: Product }) {
  return (
    <article className="flex flex-col rounded-3xl bg-panel p-3 ring-1 ring-wood/30">
      <div className="relative">
        <ProductPhoto product={p} tone="dark" className="aspect-[4/5] max-h-[50dvh] w-full rounded-xl" emojiSize="text-8xl" />
        <span className="absolute -bottom-6 right-3 flex h-20 w-20 flex-col items-center justify-center rounded-full bg-brand-500 ring-4 ring-deep">
          <span className="title-1 tabular-nums leading-none">{money(p.price)}</span>
        </span>
      </div>
      <div className="mt-3 flex min-h-0 flex-1 flex-col px-2 pb-2">
        <h3 className="heading-5 pr-20">{p.name}</h3>
        {p.description ? (
          <p className="body-6 no-scrollbar mt-2 min-h-0 overflow-y-auto text-white/65">{p.description}</p>
        ) : (
          <p className="caption-2 mt-2 text-white/40">Pregúntale al mesero cómo viene este plato.</p>
        )}
      </div>
    </article>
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
      className="focus-ring flex w-full items-center gap-4 rounded-xl py-4 text-left transition duration-300 ease-soft active:scale-[0.98] disabled:opacity-50"
    >
      <Icon size={24} className="shrink-0 text-brand-500" aria-hidden />
      <span>
        <span className="title-2 block">{title}</span>
        <span className="body-6 text-white/50">{text}</span>
      </span>
    </button>
  );
}
