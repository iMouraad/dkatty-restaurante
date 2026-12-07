"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BellRinging,
  CaretRight,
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
import { groupsFor, useOptions, withLunch, type OptionsData } from "@/lib/options";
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
  const cats = useMemo(
    () => (data?.categories ?? []).filter((c) => products.some((p) => p.category_id === c.id)),
    [data, products],
  );

  const longest = Math.max(0, ...cats.map((c) => c.name.length));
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
    <main className="client-app fixed inset-0 isolate overflow-hidden bg-night text-white">
      {/* Foto del local de fondo, oscurecida para que se lea la carta */}
      <div aria-hidden className="absolute inset-0 -z-10">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen fija de fondo */}
        <img src={BACKGROUND} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-night/80" />
      </div>

      {/* Bienvenida y tipos de comida: hojas que se pasan deslizando */}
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
            <img src="/logo-dkatty.webp" alt="D’Katty Restaurant" className="w-72 max-w-full" />
          </h1>
          <h2 className="heading-4 mt-6 font-bold">
            Bienvenido
          </h2>
          <p className="body-3 mt-3 max-w-xs text-white/70">
            {table
              ? "Ponte cómodo y mira nuestra carta. Cuando quieras pedir, toca el botón rojo de abajo y el mesero viene a tu mesa."
              : "Ponte cómodo y mira nuestra carta. Cuando quieras pedir, avísale al mesero."}
          </p>

          <button
            type="button"
            onClick={() => goTo(1)}
            className="focus-ring group mt-10 flex flex-col items-center gap-3"
            aria-label="Ver la carta"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-night shadow-lg shadow-black/40 transition duration-300 ease-soft group-hover:bg-cream group-active:scale-[0.98]">
              <ArrowRight size={28} weight="bold" className="animate-nudge" aria-hidden />
            </span>
            <span className="caption-1 text-white/60">Desliza para ver la carta</span>
          </button>
        </section>

        {/* Una hoja por cada tipo de comida: Desayunos, Platos a la carta, Mariscos... */}
        {failed ? (
          <StatusPage>
            <p className="title-2">No pudimos cargar la carta.</p>
            <p className="body-6 mt-2 text-white/50">Revisa tu conexión a internet y vuelve a intentarlo.</p>
            <button
              type="button"
              onClick={() => void load()}
              className="focus-ring button-md mt-4 rounded-full bg-white px-3 py-2 text-night transition duration-300 ease-soft hover:bg-white/90 active:scale-[0.98]"
            >
              Reintentar
            </button>
          </StatusPage>
        ) : !data ? (
          <StatusPage>
            <div aria-label="Cargando la carta" className="flex w-full max-w-sm flex-col items-center gap-4">
              <div className="h-12 w-48 animate-pulse rounded-xl bg-panel" />
              <div className="aspect-[4/5] w-full animate-pulse rounded-3xl bg-panel" />
            </div>
          </StatusPage>
        ) : cats.length === 0 ? (
          <StatusPage>
            <ForkKnife size={32} className="mx-auto text-white/40" aria-hidden />
            <p className="title-2 mt-3">La carta se está actualizando.</p>
            <p className="body-6 mt-2 text-white/50">Pide ayuda al mesero mientras tanto.</p>
          </StatusPage>
        ) : (
          cats.map((c, i) => (
            <CategoryPage
              key={c.id}
              category={c}
              products={products.filter((p) => p.category_id === c.id)}
              titleStyle={titleFont(longest, "3.75rem", "3rem")}
              onOpen={() => openCategory(c)}
              onPrev={() => goTo(i)}
              onNext={i < cats.length - 1 ? () => goTo(i + 2) : undefined}
            />
          ))
        )}
      </div>

      {/* Puntos de las hojas: uno por la bienvenida y uno por cada tipo de comida */}
      {!openCat && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-28 flex justify-center gap-2">
          {Array.from({ length: 1 + Math.max(1, cats.length) }, (_, i) => (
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
          withBell={!!table}
          options={options}
          titleStyle={titleFont(longest, "3rem", "9rem")}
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
    </main>
  );
}

/**
 * Botón redondo blanco con flecha que se mueve hacia donde lleva. Igual a ambos lados,
 * para que se vea parejo. La de la izquierda es la misma flecha volteada.
 */
function ArrowButton({ dir, label, onClick, className = "" }: { dir: "left" | "right"; label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`focus-ring flex h-16 w-16 items-center justify-center rounded-full bg-white text-night shadow-lg shadow-black/40 transition duration-300 ease-soft hover:bg-cream active:scale-[0.98] ${className}`}
    >
      <span className={dir === "left" ? "-scale-x-100" : ""}>
        <ArrowRight size={28} weight="bold" className="animate-nudge" aria-hidden />
      </span>
    </button>
  );
}

/**
 * Tamaño de los títulos de los tipos de comida. Es UNO solo para todos, calculado con el
 * nombre más largo de la carta y el ancho real de la pantalla, así que en cualquier celular
 * todos los títulos miden igual y caben en una línea. Bebas Neue usa cerca de 0.45 del alto
 * de la letra por cada carácter.
 * `gutter` es el espacio de los lados que no ocupa el texto (más en la cabecera por el botón de volver).
 */
function titleFont(longest: number, max: string, gutter: string): React.CSSProperties {
  return { fontSize: `min(${max}, calc((100vw - ${gutter}) / ${(Math.max(longest, 6) * 0.45).toFixed(2)}))` };
}

/** Hoja que ocupa toda la pantalla, para cuando la carta carga, falla o está vacía. */
function StatusPage({ children }: { children: React.ReactNode }) {
  return (
    <section className="flex h-full w-full shrink-0 snap-start flex-col items-center justify-center px-6 pb-40 text-center">
      {children}
    </section>
  );
}

/**
 * Hoja de un tipo de comida: el nombre en letras grandes y una foto general que lo
 * representa. Al tocarla se abren sus platos. La flecha de la derecha avisa que hay más.
 * Mientras no suban la foto desde Admin, se ve el logo sobre madera.
 */
function CategoryPage({
  category,
  products,
  onOpen,
  onPrev,
  onNext,
  titleStyle,
}: {
  titleStyle: React.CSSProperties;
  category: Category;
  products: Product[];
  onOpen: () => void;
  onPrev: () => void;
  onNext?: () => void;
}) {
  const cover = category.image_url ?? products.find((p) => p.image_url)?.image_url ?? null;
  return (
    <section
      aria-label={category.name}
      className="flex h-full w-full shrink-0 snap-start flex-col items-center px-6 pb-36 pt-10 text-center"
    >
      <p className="caption-3 uppercase tracking-widest text-cream/70">Nuestra carta</p>
      <h2
        style={titleStyle}
        className="mt-2 flex h-16 w-full items-center justify-center whitespace-nowrap font-display uppercase leading-none tracking-wide"
      >
        {category.name}
      </h2>

      <div className="relative mt-4 flex min-h-0 w-full max-w-sm flex-1">
        <button
          type="button"
          onClick={onOpen}
          className="focus-ring group relative flex w-full overflow-hidden rounded-3xl bg-raised ring-1 ring-wood/40 transition duration-500 ease-soft active:scale-[0.98]"
          aria-label={`Ver los platos de ${category.name}`}
        >
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto de Supabase Storage
            <img
              src={cover}
              alt=""
              className="absolute inset-0 h-full w-full object-cover transition duration-500 ease-soft group-hover:scale-[1.03]"
            />
          ) : (
            <NoPhoto />
          )}
          <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-2xl bg-night/70 px-4 py-3 backdrop-blur-md">
            <span className="body-4 text-left">
              Ver los {products.length} {products.length === 1 ? "plato" : "platos"}
            </span>
            <CaretRight size={18} weight="bold" aria-hidden />
          </span>
        </button>

        <ArrowButton
          dir="left"
          label="Volver"
          onClick={onPrev}
          className="absolute -left-4 top-1/2 -translate-y-1/2"
        />
        {onNext && (
          <ArrowButton
            dir="right"
            label="Siguiente tipo de comida"
            onClick={onNext}
            className="absolute -right-4 top-1/2 -translate-y-1/2"
          />
        )}
      </div>
    </section>
  );
}

/** Espacio de la foto mientras el negocio no la sube: el logo apagado sobre madera oscura. */
function NoPhoto() {
  return (
    <span aria-hidden className="absolute inset-0 flex items-center justify-center bg-raised">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo fijo */}
      <img src="/logo-dkatty.webp" alt="" className="w-2/3 max-w-60 opacity-15" />
    </span>
  );
}

/**
 * Los platos de un tipo de comida a pantalla completa, como historias: la foto ocupa
 * todo y encima flotan el nombre, qué lleva y el precio. Se pasan deslizando o con la flecha.
 */
function DishCarousel({
  category,
  products,
  onBack,
  withBell,
  titleStyle,
  options,
}: {
  category: Category;
  products: Product[];
  onBack: () => void;
  withBell: boolean;
  titleStyle: React.CSSProperties;
  options: OptionsData;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);

  function onScroll() {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  function goTo(i: number) {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }

  return (
    <section aria-label={category.name} className="animate-fade-up absolute inset-0 z-30 bg-night">
      <ul ref={track} onScroll={onScroll} className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto">
        {products.map((p) => (
          <li key={p.id} className="relative h-full w-full shrink-0 snap-start overflow-hidden">
            <DishSlide product={p} withBell={withBell} options={options} />
          </li>
        ))}
      </ul>

      {/* Arriba: barritas de avance, volver y el tipo de comida */}
      <header className="pointer-events-none absolute inset-x-0 top-0 px-4 pt-3">
        {products.length > 1 && (
          <div aria-hidden className="flex gap-1">
            {products.map((p, i) => (
              <span
                key={p.id}
                className={`h-1 flex-1 rounded-full transition duration-500 ease-soft ${i <= index ? "bg-white" : "bg-white/30"}`}
              />
            ))}
          </div>
        )}
        <div className="relative mt-8 flex min-h-12 items-center justify-center px-14">
          <button
            type="button"
            onClick={onBack}
            className="focus-ring pointer-events-auto absolute left-0 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-xl bg-night/50 ring-1 ring-white/20 backdrop-blur-md transition duration-300 ease-soft hover:bg-night/70 active:scale-[0.98]"
            aria-label="Volver a la carta"
          >
            <ArrowLeft size={22} weight="bold" aria-hidden />
          </button>
          <h2
            style={titleStyle}
            className="whitespace-nowrap text-center font-display uppercase leading-none tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]"
          >
            {category.name}
          </h2>
        </div>
      </header>

      {index > 0 && (
        <ArrowButton
          dir="left"
          label="Plato anterior"
          onClick={() => goTo(index - 1)}
          className={`absolute left-3 -translate-y-1/2 ${withBell ? "top-[calc((100%-20rem)/2+2.5rem)]" : "top-[calc((100%-15rem)/2+2.5rem)]"}`}
        />
      )}
      {index < products.length - 1 && (
        <ArrowButton
          dir="right"
          label="Plato siguiente"
          onClick={() => goTo(index + 1)}
          className={`absolute right-3 -translate-y-1/2 ${withBell ? "top-[calc((100%-20rem)/2+2.5rem)]" : "top-[calc((100%-15rem)/2+2.5rem)]"}`}
        />
      )}
    </section>
  );
}

/**
 * Un plato a pantalla completa: la foto de fondo y abajo, sobre una franja oscura, nombre, qué lleva y precio.
 *
 * Fotos verticales (como las del celular): llenan toda la pantalla.
 * Fotos horizontales o cuadradas: si se estiraran a pantalla completa habría que agrandarlas
 * 4 o 5 veces y recortarles los lados, y se verían borrosas. Por eso se muestran enteras y
 * nítidas en el centro, sobre la misma foto desenfocada que llena el fondo.
 */
function DishSlide({ product: p, withBell, options }: { product: Product; withBell: boolean; options: OptionsData }) {
  const ingredients = ingredientList(p.ingredients);
  // Presas que quedan y extras con su precio, en una línea por grupo
  const choices = groupsFor(p.id, options)
    .map((g) => {
      const left = g.options.filter((o) => o.available);
      if (left.length === 0) return `${g.name}: se acabó por hoy`;
      const names = left.map((o) => (Number(o.price_delta) > 0 ? `${o.name} +${money(o.price_delta)}` : o.name));
      const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} o ${names.at(-1)}` : names[0];
      return `${g.name}: ${list}`;
    });
  const [shape, setShape] = useState<"loading" | "tall" | "wide">("loading");
  return (
    <article className="h-full w-full">
      {p.image_url ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- fotos de Supabase Storage, ya optimizadas al subirlas */}
          <img
            src={p.image_url}
            alt={shape === "wide" ? "" : p.name}
            loading="lazy"
            onLoad={(e) => {
              const img = e.currentTarget;
              setShape(img.naturalWidth / img.naturalHeight > 0.8 ? "wide" : "tall");
            }}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-soft ${
              shape === "loading" ? "opacity-0" : "opacity-100"
            } ${shape === "wide" ? "scale-125 blur-2xl brightness-50" : ""}`}
          />
          {shape === "wide" && (
            <div
              className={`absolute inset-x-0 top-28 flex items-center justify-center ${withBell ? "bottom-80" : "bottom-60"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- la misma foto, entera y nítida */}
              <img src={p.image_url} alt={p.name} className="animate-fade-up max-h-full w-full object-contain shadow-2xl shadow-black/60" />
            </div>
          )}
        </>
      ) : (
        <NoPhoto />
      )}
      {/* Franja de alto fijo: el nombre siempre arranca en el mismo lugar en todos los platos.
          Sin desenfoque de fondo: dentro del carrusel deja líneas raras en algunos navegadores. */}
      <div
        className={`absolute inset-x-0 bottom-0 flex flex-col bg-night/90 px-6 pt-9 ${withBell ? "h-80 pb-28" : "h-60 pb-8"}`}
      >
        <span className="absolute -top-7 right-6 rounded-full bg-brand-500 px-4 pb-1 pt-2 font-display text-4xl tabular-nums shadow-lg shadow-black/40">
          {money(p.price)}
        </span>
        <h3 className="line-clamp-2 font-display text-5xl uppercase leading-none tracking-wide">{p.name}</h3>
        {choices.map((c) => (
          <p key={c} className="caption-1 mt-2 line-clamp-1 text-cream">
            {c}
          </p>
        ))}
        <div className="mt-3 min-h-0 flex-1 overflow-hidden">
          {p.description ? (
            <p className="body-6 line-clamp-3 text-white/80">{p.description}</p>
          ) : (
            ingredients.length === 0 && <p className="body-6 text-white/60">Pregúntale al mesero cómo viene este plato.</p>
          )}
          {ingredients.length > 0 && (
            <p className="caption-1 mt-2 line-clamp-2 text-cream/80">Lleva: {ingredients.join(", ")}</p>
          )}
        </div>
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
