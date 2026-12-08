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
import { ingredientList } from "@/lib/photos";
import { groupsFor, lunchOpen, useOptions, withLunch, type OptionsData } from "@/lib/options";
import { Sheet } from "@/components/carta/Sheet";

/**
 * Foto del patio bajo la pérgola. Es temporal, de Unsplash (Aaron Murray Vazquez, licencia
 * Unsplash); se cambia por la foto real del local cuando la familia la tome.
 */
const PATIO = "/ambiente/patio.webp";


export type TableInfo = { token: string; number: number };

/**
 * Carta del cliente, pensada para celular. Se siente como estar sentado bajo la pérgola:
 * la foto del patio de fondo, sombra de hojas, madera y terracota.
 *
 * 1. Bienvenida: el logo se enciende como el letrero de la entrada.
 * 2. Se desliza y aparecen todos los tipos de comida, con el almuerzo de hoy primero.
 * 3. Al tocar uno, sus platos a pantalla completa, uno por deslizada.
 * El botón de abajo llama al mesero, que es quien toma el pedido.
 */
export function CustomerHome({ table }: { table?: TableInfo }) {
  const [data, setData] = useState<{ categories: Category[]; products: Product[] } | null>(null);
  const [openCat, setOpenCat] = useState<Category | null>(null);
  const [openAt, setOpenAt] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [pendingCalls, setPendingCalls] = useState<CallType[]>([]);
  const [comingCalls, setComingCalls] = useState<CallType[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [page, setPage] = useState(0);
  const root = useRef<HTMLElement>(null);
  const pager = useRef<HTMLDivElement>(null);
  const { data: options } = useOptions();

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

  const products = useMemo(() => withLunch(data?.products ?? [], options), [data, options]);
  const lunchCat = options.lunch?.full_product
    ? products.find((p) => p.id === options.lunch?.full_product)?.category_id
    : undefined;
  const lunchIsOpen = lunchOpen(options);
  // El almuerzo de hoy siempre va primero, aunque su tipo de comida esté más abajo en la carta
  const cats = useMemo(() => {
    const list = (data?.categories ?? []).filter((c) => products.some((p) => p.category_id === c.id));
    const i = lunchIsOpen ? list.findIndex((c) => c.id === lunchCat) : -1;
    return i > 0 ? [list[i], ...list.slice(0, i), ...list.slice(i + 1)] : list;
  }, [data, products, lunchCat, lunchIsOpen]);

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

  // Abre los platos de un tipo de comida; si tocó una fotito, empieza en ese plato
  function openCategory(c: Category, start = 0) {
    window.history.pushState({ carta: c.id }, "");
    setOpenAt(start);
    setOpenCat(c);
  }

  // La pestaña del tipo de comida que se está viendo queda siempre a la vista
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = tabs.current?.querySelector<HTMLElement>('[aria-current="true"]');
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [page]);

  function closeCategory() {
    if (window.history.state?.carta) window.history.back();
    else setOpenCat(null);
  }

  function goTo(i: number) {
    const el = pager.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }

  // Al deslizar, la foto del patio se mueve un poco, como girar la cabeza en el patio.
  // Se pasa como variable CSS para no volver a dibujar la carta en cada movimiento.
  function onPagerScroll() {
    const el = pager.current;
    if (!el) return;
    const x = el.scrollLeft / el.clientWidth;
    const max = Math.max(1, el.scrollWidth / el.clientWidth - 1);
    // --deslizado: cuánto se salió de la bienvenida (oscurece el patio)
    // --avance: cuánto recorrió de toda la carta (mueve el patio)
    root.current?.style.setProperty("--deslizado", Math.min(1, Math.max(0, x)).toFixed(3));
    root.current?.style.setProperty("--avance", Math.min(1, Math.max(0, x / max)).toFixed(3));
    setPage(Math.round(x));
  }

  return (
    <main ref={root} className="client-app carta fixed inset-0 isolate overflow-hidden bg-fronda font-carta text-luz">
      {/* El patio de fondo, con la sombra de las hojas encima */}
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
        {/* Al abrir, la cámara entra despacio al patio */}
        <div className="camara absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto fija de fondo */}
          <img src={PATIO} alt="" className="patio-fondo absolute inset-y-0 left-0 h-full w-[125%] max-w-none object-cover" />
        </div>
        <div className="sombra-hojas absolute inset-0" />
        <div className="sol-entre-hojas absolute inset-0">
          <span />
          <span />
          <span />
        </div>
      </div>

      <div
        ref={pager}
        onScroll={onPagerScroll}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
      >
        {/* Bienvenida */}
        <section
          aria-label="Bienvenida"
          inert={page !== 0}
          className="bienvenida relative flex h-full w-full shrink-0 snap-start flex-col items-center justify-center px-6 pb-36 text-center"
        >
          {/* El logo se escribe solo y al final el gorro de chef cae sobre la D */}
          <h1 className="relative block w-[min(88vw,30rem)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo fijo, ya limpio y en su color */}
            <img
              src="/logo-cuerpo.webp"
              alt="D’Katty Restaurant"
              width={1728}
              height={1110}
              className="logo-escribe block h-auto w-full"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- el gorro del mismo logo, en su sitio */}
            <img
              src="/logo-gorro.webp"
              alt=""
              aria-hidden
              width={1728}
              height={1110}
              className="logo-gorro absolute inset-0 h-full w-full"
            />
          </h1>
          <p className="saludo mt-10 font-serif-carta text-5xl leading-none">
            <span className="sr-only">Bienvenido</span>
            {"Bienvenido".split("").map((letter, i) => (
              <span key={i} aria-hidden className="letra inline-block" style={{ "--i": i } as React.CSSProperties}>
                {letter}
              </span>
            ))}
          </p>
          <p className="body-3 mt-5 max-w-xs text-luz/85">
            {table
              ? "Ponte cómodo y mira nuestra carta. Cuando quieras pedir, toca el botón de abajo y el mesero viene a tu mesa."
              : "Ponte cómodo y mira nuestra carta. Cuando quieras pedir, avísale al mesero."}
          </p>

          <button
            type="button"
            onClick={() => goTo(1)}
            className="focus-ring button-md mt-10 flex min-h-12 items-center gap-3 rounded-full bg-miel py-3 pl-6 pr-4 text-fronda shadow-[0_10px_30px_-8px_rgba(0,0,0,0.6)] transition duration-300 ease-soft hover:bg-miel-clara active:scale-[0.98]"
          >
            Desliza para ver la carta
            <ArrowRight size={20} weight="bold" className="animate-nudge" aria-hidden />
          </button>
        </section>

        {/* La carta: un tipo de comida por pantalla, se pasa deslizando */}
        {failed || !data || cats.length === 0 ? (
          <section aria-label="Carta" inert={page !== 1} className="flex h-full w-full shrink-0 snap-start items-center justify-center px-6 pb-36">
            <div className="w-full max-w-sm">
              {failed ? (
                <Status>
                  <p className="title-2">No pudimos cargar la carta.</p>
                  <p className="body-6 mt-2 text-luz/75">Revisa tu conexión a internet y vuelve a intentarlo.</p>
                  <button
                    type="button"
                    onClick={() => void load()}
                    className="focus-ring button-md mt-4 min-h-11 rounded-full bg-miel px-5 py-2 text-fronda transition duration-300 ease-soft hover:bg-miel-clara active:scale-[0.98]"
                  >
                    Reintentar
                  </button>
                </Status>
              ) : !data ? (
                <div aria-label="Cargando la carta" className="h-64 animate-pulse rounded-3xl bg-fronda-alta/70" />
              ) : (
                <Status>
                  <ForkKnife size={32} className="mx-auto text-miel" aria-hidden />
                  <p className="title-2 mt-3">La carta se está actualizando.</p>
                  <p className="body-6 mt-2 text-luz/75">Pide ayuda al mesero mientras tanto.</p>
                </Status>
              )}
            </div>
          </section>
        ) : (
          cats.map((c, i) => (
            <CategoryPage
              key={c.id}
              category={c}
              products={products.filter((p) => p.category_id === c.id)}
              options={options}
              isLunch={c.id === lunchCat && lunchIsOpen}
              active={page === i + 1}
              withBell={!!table}
              onOpen={(start) => openCategory(c, start)}
            />
          ))
        )}
      </div>

      {/* Arriba: todos los tipos de comida con nombre; se toca uno para ir directo */}
      {cats.length > 0 && page > 0 && !openCat && (
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-fronda/90 via-fronda/50 to-transparent pb-10 pt-4">
          <nav
            ref={tabs}
            aria-label="Tipos de comida"
            className="no-scrollbar pointer-events-auto flex gap-2 overflow-x-auto px-4 py-1"
          >
            {cats.map((c, i) => {
              const current = i + 1 === page;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => goTo(i + 1)}
                  aria-current={current ? "true" : undefined}
                  className={`focus-ring button-sm flex min-h-10 shrink-0 items-center rounded-full px-4 transition duration-300 ease-soft active:scale-[0.98] ${
                    current
                      ? "bg-miel text-fronda shadow-[0_6px_18px_-6px_rgba(0,0,0,0.6)]"
                      : "bg-fronda/55 text-luz/85 ring-1 ring-luz/15 backdrop-blur-md hover:bg-fronda/80 hover:text-luz"
                  }`}
                >
                  {c.id === lunchCat && lunchIsOpen ? "Almuerzo de hoy" : c.name}
                </button>
              );
            })}
          </nav>
        </header>
      )}

      {/* Flechas para pasar de un tipo de comida a otro (también se puede deslizar) */}
      {cats.length > 0 && page > 0 && !openCat && (
        <>
          <ArrowButton dir="left" label="Anterior" onClick={() => goTo(page - 1)} className="absolute left-3 top-[38%] z-20 -translate-y-1/2" />
          {page < cats.length && (
            <ArrowButton dir="right" label="Siguiente tipo de comida" onClick={() => goTo(page + 1)} className="absolute right-3 top-[38%] z-20 -translate-y-1/2" />
          )}
        </>
      )}

      {/* Platos de un tipo de comida */}
      {openCat && (
        <DishCarousel
          key={`${openCat.id}-${openAt}`}
          category={openCat}
          start={openAt}
          products={products.filter((p) => p.category_id === openCat.id)}
          onBack={closeCategory}
          withBell={!!table}
          options={options}
        />
      )}

      {/* Timbre del mesero (solo con mesa) */}
      {table && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className={`focus-ring button-md pointer-events-auto relative mx-auto flex min-h-14 w-full max-w-lg items-center justify-center gap-2 rounded-full px-4 py-4 shadow-[0_12px_32px_-10px_rgba(0,0,0,0.7)] transition duration-300 ease-soft active:scale-[0.98] ${
              waiting || coming ? "bg-hoja text-fronda" : "bg-terracota text-white hover:bg-terracota-oscura"
            }`}
            aria-label="Llamar al mesero o pedir la cuenta"
          >
            {/* Mientras espera al mesero, el botón late suave para que sepa que el aviso sigue en pie */}
            {(waiting || coming) && <span aria-hidden className="timbre-eco absolute inset-0 rounded-full" />}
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
          <div key={toast} className="animate-fade-up body-5 flex items-center gap-2 rounded-full bg-fronda-alta px-4 py-2 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7)] ring-1 ring-luz/10">
            <CheckCircle size={18} weight="fill" className="text-hoja" aria-hidden />
            {toast}
          </div>
        </div>
      )}

      {table && (
        <Sheet open={helpOpen} onClose={() => setHelpOpen(false)} title="¿Qué necesitas?" tone="carta">
          <div className="divide-y divide-luz/10">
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
    </main>
  );
}

/** Mensaje centrado para cuando la carta falla o está vacía */
function Status({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl bg-fronda-alta/80 px-6 py-10 text-center ring-1 ring-luz/10">{children}</div>;
}

/** El precio más bajo de un tipo de comida, para decir "desde $3.00" */
const fromPrice = (list: Product[]) => (list.length ? Math.min(...list.map((p) => Number(p.price))) : 0);

/**
 * Un tipo de comida a pantalla completa: su foto de fondo (o el patio con el letrero
 * apagado mientras no la suben), el nombre, desde cuánto cuesta y el botón para ver
 * sus platos. El almuerzo de hoy además dice la sopa y el segundo del día.
 */
function CategoryPage({
  category,
  products,
  options,
  isLunch,
  active,
  withBell,
  onOpen,
}: {
  category: Category;
  products: Product[];
  options: OptionsData;
  isLunch: boolean;
  active: boolean;
  withBell: boolean;
  onOpen: (start?: number) => void;
}) {
  const cover = category.image_url ?? products.find((p) => p.image_url)?.image_url ?? null;
  // Tres platos con foto para abrir el apetito (el almuerzo ya dice la sopa y el segundo)
  const peek = isLunch
    ? []
    : products
        .map((p, i) => ({ p, i }))
        .filter(({ p }) => p.image_url)
        .slice(0, 3);
  const full = isLunch ? (products.find((p) => p.id === options.lunch?.full_product) ?? products[0]) : undefined;
  const lunchLines = full
    ? groupsFor(full.id, options).map((g) => {
        const left = g.options.filter((o) => o.available).map((o) => o.name);
        return { name: g.name, text: left.length ? left.join(" o ") : "se acabó por hoy" };
      })
    : [];
  return (
    <section
      aria-label={category.name}
      inert={!active}
      data-active={active}
      className={`pagina relative flex h-full w-full shrink-0 snap-start flex-col justify-end overflow-hidden ${withBell ? "pb-28" : "pb-10"}`}
    >
      {cover ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto de Supabase Storage */}
          <img src={cover} alt="" className="portada absolute inset-0 h-full w-full object-cover" />
          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-fronda via-fronda/70 to-fronda/0" />
        </>
      ) : (
        // Sin foto todavía: el patio de fondo y el letrero apagado, no una foto que confunda
        <span aria-hidden className="absolute inset-x-0 top-[18%] flex justify-center">
          <span className="letrero block h-40 w-72 opacity-20" />
        </span>
      )}

      <div className="entra relative mx-auto w-full max-w-lg px-6">
        <h2 className="font-serif-carta text-5xl leading-none text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
          {isLunch ? "Almuerzo de hoy" : category.name}
        </h2>
        <p className="body-5 mt-3 text-luz/85">
          {products.length} {products.length === 1 ? "plato" : "platos"} · desde{" "}
          <span className="font-semibold tabular-nums text-miel">{money(full ? full.price : fromPrice(products))}</span>
        </p>
        {lunchLines.length > 0 && (
          <div className="mt-4 space-y-2 rounded-3xl bg-fronda/70 p-4 ring-1 ring-luz/10 backdrop-blur-md">
            {lunchLines.map((l) => (
              <p key={l.name} className="body-6">
                <span className="font-semibold text-miel">{l.name}:</span> {l.text}
              </p>
            ))}
          </div>
        )}
        {peek.length >= 2 && (
          <ul className="mt-5 grid grid-cols-3 gap-3">
            {peek.map(({ p, i }) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onOpen(i)}
                  className="focus-ring group block w-full rounded-2xl text-left"
                >
                  <span className="block aspect-square overflow-hidden rounded-2xl bg-fronda-alta ring-1 ring-luz/15 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.8)]">
                    {/* eslint-disable-next-line @next/next/no-img-element -- foto de Supabase Storage */}
                    <img
                      src={p.image_url!}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 ease-soft group-hover:scale-105 group-active:scale-[0.97]"
                    />
                  </span>
                  <span className="caption-4 mt-1.5 line-clamp-1 block text-luz/90">{p.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => onOpen()}
          className="focus-ring button-md mt-6 flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-miel px-6 py-3 text-fronda shadow-[0_10px_30px_-8px_rgba(0,0,0,0.6)] transition duration-300 ease-soft hover:bg-miel-clara active:scale-[0.98]"
        >
          Ver los platos
          <ArrowRight size={20} weight="bold" aria-hidden />
        </button>
      </div>
    </section>
  );
}

/** Botón redondo con flecha, igual a ambos lados (el izquierdo es la misma flecha volteada) */
function ArrowButton({ dir, label, onClick, className = "" }: { dir: "left" | "right"; label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`focus-ring flex h-14 w-14 items-center justify-center rounded-full bg-luz/95 text-fronda shadow-[0_10px_28px_-8px_rgba(0,0,0,0.7)] transition duration-300 ease-soft hover:bg-miel active:scale-[0.98] ${className}`}
    >
      <span className={dir === "left" ? "-scale-x-100" : ""}>
        <ArrowRight size={24} weight="bold" aria-hidden />
      </span>
    </button>
  );
}

/** Espacio de la foto del plato mientras no la suben: el patio desenfocado y el letrero apagado */
function NoPhoto() {
  return (
    <span aria-hidden className="absolute inset-0 overflow-hidden bg-fronda">
      {/* eslint-disable-next-line @next/next/no-img-element -- foto fija */}
      <img src={PATIO} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />
      <span className="absolute inset-0 flex items-center justify-center pb-8">
        <span className="letrero block h-28 w-48 opacity-50" />
      </span>
    </span>
  );
}

/**
 * Los platos de un tipo de comida a pantalla completa, como historias: la foto ocupa
 * todo y abajo, sobre la sombra del follaje, el nombre, qué lleva y el precio.
 */
function DishCarousel({
  category,
  start,
  products,
  onBack,
  withBell,
  options,
}: {
  category: Category;
  start: number;
  products: Product[];
  onBack: () => void;
  withBell: boolean;
  options: OptionsData;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(start);

  // Si tocó una fotito, se abre directo en ese plato (sin animar el recorrido)
  useEffect(() => {
    const el = track.current;
    if (el && start > 0) el.scrollTo({ left: start * el.clientWidth, behavior: "instant" });
  }, [start]);

  function onScroll() {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  function goTo(i: number) {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }

  const arrowTop = "top-[38%]";

  return (
    <section aria-label={category.name} className="abrir-platos absolute inset-0 z-30 bg-fronda">
      <ul ref={track} onScroll={onScroll} className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto">
        {products.map((p, i) => (
          <li
            key={p.id}
            aria-label={`${i + 1} de ${products.length}`}
            className="relative h-full w-full shrink-0 snap-start overflow-hidden"
          >
            <DishSlide product={p} withBell={withBell} options={options} active={i === index} />
          </li>
        ))}
      </ul>

      {/* Arriba: avance, volver y el tipo de comida */}
      <header className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-fronda/80 to-transparent px-4 pb-8 pt-3">
        {products.length > 1 && (
          <div aria-hidden className="flex gap-1">
            {products.map((p, i) => (
              <span
                key={p.id}
                className={`h-1 flex-1 rounded-full transition duration-500 ease-soft ${i <= index ? "bg-miel" : "bg-luz/30"}`}
              />
            ))}
          </div>
        )}
        <div className="relative mt-6 flex min-h-12 items-center justify-center px-14">
          <button
            type="button"
            onClick={onBack}
            className="focus-ring pointer-events-auto absolute left-0 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-fronda/70 ring-1 ring-luz/20 backdrop-blur-md transition duration-300 ease-soft hover:bg-fronda active:scale-[0.98]"
            aria-label="Volver a la carta"
          >
            <ArrowLeft size={22} weight="bold" aria-hidden />
          </button>
          <h2 className="truncate text-center font-serif-carta text-2xl leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
            {category.name}
          </h2>
        </div>
      </header>

      {index > 0 && (
        <ArrowButton dir="left" label="Plato anterior" onClick={() => goTo(index - 1)} className={`absolute left-3 -translate-y-1/2 ${arrowTop}`} />
      )}
      {index < products.length - 1 && (
        <ArrowButton dir="right" label="Plato siguiente" onClick={() => goTo(index + 1)} className={`absolute right-3 -translate-y-1/2 ${arrowTop}`} />
      )}
    </section>
  );
}

/**
 * Un plato a pantalla completa: la foto de fondo y abajo, sobre la sombra del follaje,
 * nombre, presas o lo del día, qué lleva y precio.
 *
 * La foto llena todo el espacio de arriba (recortada, nunca estirada ni borrosa) y el panel
 * de abajo mide lo que mide su texto.
 */
function DishSlide({
  product: p,
  withBell,
  options,
  active,
}: {
  product: Product;
  withBell: boolean;
  options: OptionsData;
  active: boolean;
}) {
  const ingredients = ingredientList(p.ingredients);
  // Presas que quedan, sopa y segundo de hoy, y extras con su precio, en una línea por grupo
  const choices = groupsFor(p.id, options).map((g) => {
    const left = g.options.filter((o) => o.available);
    if (left.length === 0) return { name: g.name, text: "se acabó por hoy" };
    const names = left.map((o) => (Number(o.price_delta) > 0 ? `${o.name} +${money(o.price_delta)}` : o.name));
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} o ${names.at(-1)}` : names[0];
    return { name: g.name, text: list };
  });
  const [loaded, setLoaded] = useState(false);
  return (
    <article className="flex h-full w-full flex-col bg-fronda">
      {/* La foto llena todo lo que queda arriba del panel */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {p.image_url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- fotos de Supabase Storage, ya optimizadas al subirlas */}
            <img
              src={p.image_url}
              alt={p.name}
              loading="lazy"
              onLoad={() => setLoaded(true)}
              className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-1000 ease-soft ${loaded ? "scale-100 opacity-100" : "scale-[1.06] opacity-0"}`}
            />
          </>
        ) : (
          <NoPhoto />
        )}
      </div>
      <div
        className={`relative -mt-8 flex max-h-[21rem] shrink-0 flex-col rounded-t-[2rem] bg-fronda px-6 pt-8 ring-1 ring-luz/10 ${withBell ? "pb-28" : "pb-8"}`}
      >
        <span className="absolute -top-6 right-6 rounded-2xl bg-miel px-4 py-2 font-serif-carta text-3xl tabular-nums text-fronda shadow-[0_10px_24px_-8px_rgba(0,0,0,0.7)]">
          <PriceRoll value={p.price} active={active} />
        </span>
        <h3 className="line-clamp-2 pr-24 font-serif-carta text-4xl leading-tight">{p.name}</h3>
        {choices.map((c) => (
          <p key={c.name} className="caption-2 mt-2 line-clamp-1 text-luz/85">
            <span className="font-semibold text-miel">{c.name}:</span> {c.text}
          </p>
        ))}
        <div className="mt-3 min-h-0 overflow-hidden">
          {p.description ? (
            <p className="body-6 line-clamp-3 text-luz/80">{p.description}</p>
          ) : (
            ingredients.length === 0 && <p className="body-6 text-luz/70">Pregúntale al mesero cómo viene este plato.</p>
          )}
          {ingredients.length > 0 && <p className="caption-2 mt-2 line-clamp-2 text-luz/75">Lleva: {ingredients.join(", ")}</p>}
        </div>
      </div>
    </article>
  );
}

/**
 * El precio gira como un contador cada vez que su plato aparece en pantalla: cada número
 * es una tira del 0 al 9 que rueda hasta su cifra. Quien usa lector de pantalla oye el precio normal.
 */
function PriceRoll({ value, active }: { value: number | string; active: boolean }) {
  const text = money(value);
  let n = 0;
  return (
    <span className="precio-rueda inline-flex" data-active={active}>
      <span className="sr-only">{text}</span>
      {text.split("").map((ch, i) =>
        /\d/.test(ch) ? (
          <span
            key={i}
            aria-hidden
            className="cifra"
            style={{ "--d": Number(ch), "--i": n++ } as React.CSSProperties}
          >
            <span className="tira">
              {"0123456789".split("").map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} aria-hidden>
            {ch}
          </span>
        ),
      )}
    </span>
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
      className="focus-ring flex min-h-16 w-full items-center gap-4 rounded-xl py-4 text-left transition duration-300 ease-soft active:scale-[0.98] disabled:opacity-60"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-terracota/90 text-white">
        <Icon size={22} aria-hidden />
      </span>
      <span>
        <span className="title-2 block">{title}</span>
        <span className="body-6 text-luz/70">{text}</span>
      </span>
    </button>
  );
}
