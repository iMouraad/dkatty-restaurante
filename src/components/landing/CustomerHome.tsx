"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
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

/** Foto del local. Cambiar por la foto de la fachada cuando llegue. */
const BACKGROUND = "/fondo-local.webp";

export type TableInfo = { token: string; number: number };

/**
 * Carta del cliente, pensada para celular. Solo para mirar: el cliente elige qué quiere
 * y llama al mesero con el timbre, que es quien toma el pedido.
 * Arriba los tipos de comida (Desayunos, Platos a la carta...) y abajo la lista de sus platos.
 * Si llega por el QR (`table`), el timbre avisa al mesero con el número de mesa.
 */
export function CustomerHome({ table }: { table?: TableInfo }) {
  const [data, setData] = useState<{ categories: Category[]; products: Product[] } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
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
    <div className="client-app relative isolate flex min-h-dvh flex-1 flex-col overflow-x-clip bg-night text-white">
      {/* Foto del local de fondo, oscurecida para que se lea la carta */}
      <div aria-hidden className="fixed inset-0 -z-10">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen fija de fondo */}
        <img src={BACKGROUND} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-night/90" />
      </div>
      <a
        href="#platos"
        className="focus-ring button-sm sr-only rounded-full bg-brand-500 px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
      >
        Saltar a la carta
      </a>

      {/* Cabecera y tipos de comida */}
      {/* Bienvenida con la foto del local */}
      <section className="relative flex h-[40dvh] min-h-64 items-end" aria-label="Bienvenida">
        {/* eslint-disable-next-line @next/next/no-img-element -- foto del local */}
        <img src={BACKGROUND} alt="" aria-hidden className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-night/80" />
        <div className="mx-auto flex w-full max-w-lg flex-col items-center px-4 pb-6 text-center">
          <h1>
            {/* eslint-disable-next-line @next/next/no-img-element -- logo fijo; el negro se funde con el fondo */}
            <img src="/logo-dkatty.png" alt="D’Katty Restaurant" className="w-72 max-w-full" />
          </h1>
          <p className="caption-3 mt-2 uppercase tracking-widest text-white/70">
            {table ? `Bienvenido · Mesa ${table.number}` : "Bienvenido"}
          </p>
          <p className="body-6 mt-1 text-white/60">Mira la carta y llama al mesero cuando quieras pedir.</p>
        </div>
      </section>

      <header className="sticky top-0 z-20 bg-night/80 backdrop-blur-xl">
        {cats.length > 1 && (
          <nav aria-label="Tipos de comida" className="mx-auto max-w-lg">
            <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
              {cats.map((c) => {
                const active = c.id === currentId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelected(c.id);
                      window.scrollTo({ top: 0 });
                    }}
                    aria-pressed={active}
                    className={`focus-ring button-sm shrink-0 rounded-full px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                      active ? "bg-white text-night" : "bg-white/10 text-white/70 hover:text-white"
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main id="platos" className="mx-auto w-full max-w-lg flex-1 px-4 pb-32">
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
          <ul aria-label="Cargando la carta" className="divide-y divide-white/10">
            {[0, 1, 2, 3, 4].map((i) => (
              <li key={i} className="flex items-center gap-4 py-4">
                <div className="h-16 w-16 shrink-0 animate-pulse rounded-xl bg-panel" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-panel" />
                  <div className="h-3 w-1/4 animate-pulse rounded bg-panel" />
                </div>
              </li>
            ))}
          </ul>
        ) : cats.length === 0 ? (
          <div className="py-16 text-center">
            <ForkKnife size={32} className="mx-auto text-white/40" aria-hidden />
            <p className="title-2 mt-3">La carta se está actualizando.</p>
            <p className="body-6 mt-2 text-white/50">Pide ayuda al mesero mientras tanto.</p>
          </div>
        ) : (
          <ul className="divide-y divide-white/10">
            {products
              .filter((p) => p.category_id === currentId)
              .map((p) => (
                <li key={p.id}>
                  <DishRow product={p} onOpen={() => setDetail(p)} />
                </li>
              ))}
          </ul>
        )}
      </main>

      {/* Timbre del mesero (solo con mesa) */}
      {table && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-night/80 px-4 backdrop-blur-xl pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className={`focus-ring button-md pointer-events-auto mx-auto flex w-full max-w-lg items-center justify-center gap-2 rounded-full px-3 py-4 transition duration-300 ease-soft active:scale-[0.98] ${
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
        <div className="pointer-events-none fixed inset-x-0 top-24 z-[60] flex justify-center px-4" role="status">
          <div className="body-5 flex items-center gap-2 rounded-full bg-raised px-4 py-2">
            <CheckCircle size={18} weight="fill" className="text-emerald-400" aria-hidden />
            {toast}
          </div>
        </div>
      )}

      {detail && <DishSheet product={detail} onClose={() => setDetail(null)} />}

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

/** Plato en la lista: foto pequeña, nombre y precio. Al tocarlo se abre en grande. */
function DishRow({ product: p, onOpen }: { product: Product; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="focus-ring flex w-full items-center gap-4 rounded-xl py-4 text-left transition duration-300 ease-soft active:scale-[0.98]"
      aria-label={`Ver detalle de ${p.name}, ${money(p.price)}`}
    >
      <ProductPhoto product={p} tone="dark" className="h-16 w-16 shrink-0 rounded-xl" emojiSize="text-3xl" />
      <span className="min-w-0 flex-1">
        <span className="title-3 block">{p.name}</span>
        {p.description && <span className="caption-2 mt-1 line-clamp-1 text-white/50">{p.description}</span>}
      </span>
      <span className="title-3 shrink-0 tabular-nums text-white/80">{money(p.price)}</span>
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
