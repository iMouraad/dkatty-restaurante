"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Bag, Bank, CreditCard, Money, Note, Receipt } from "@phosphor-icons/react";
import { errorText, supabase } from "@/lib/supabase";
import { useFlash, useLiveRefresh, useNow, useStaff } from "@/lib/hooks";
import { clock, money, PAYMENT_LABEL, STATUS_LABEL } from "@/lib/format";
import type { Cart, Category, DiningTable, Order, OrderStatus, PaymentMethod, Product, WaiterCall } from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";
import { CallAlert } from "@/components/CallAlert";
import { MenuPicker } from "@/components/MenuPicker";
import { OrderTicket, cartCount, cartItems, cartKey, cartTotal, type CartLine } from "@/components/OrderTicket";
import { Sheet } from "@/components/carta/Sheet";
import { Flash } from "@/components/ui";
import { StaffLoading } from "@/components/staff";

/** Colores del estado de cada ronda sobre fondo oscuro */
const ROUND_STYLE: Record<OrderStatus, string> = {
  nuevo: "bg-sky-500/15 text-sky-300",
  preparando: "bg-orange-500/15 text-orange-300",
  listo: "bg-emerald-500 text-night",
  entregado: "bg-white/10 text-white/60",
  cancelado: "bg-red-500/15 text-red-300",
};

const PAY_ICON = { efectivo: Money, tarjeta: CreditCard, transferencia: Bank } as const;

export function TableView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const profile = useStaff(["mesero"]);
  const now = useNow();
  const { flash, show } = useFlash();

  const [table, setTable] = useState<DiningTable | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [calls, setCalls] = useState<WaiterCall[]>([]);
  const [cart, setCart] = useState<Cart>({});
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<"pedido" | "cuenta">("pedido");
  const [ticketOpen, setTicketOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      const [t, c, p] = await Promise.all([
        supabase.from("dining_tables").select("*").eq("id", id).maybeSingle<DiningTable>(),
        supabase.from("categories").select("*").eq("active", true).order("sort_order"),
        supabase.from("products").select("*").eq("available", true).order("sort_order"),
      ]);
      if (!t.data) {
        router.replace("/mesero");
        return;
      }
      setTable(t.data);
      setCategories((c.data as Category[]) ?? []);
      setProducts((p.data as Product[]) ?? []);
    })();
  }, [profile, id, router]);

  // Venimos de tocar "Voy en camino" en el tablero
  useEffect(() => {
    if (!table || search.get("en-camino") !== "1") return;
    show(`Le avisamos a la Mesa ${table.number} que vas en camino`);
    router.replace(`/mesero/mesa/${id}`, { scroll: false });
  }, [table, search, show, router, id]);

  const loadOrders = useCallback(async () => {
    const [o, c] = await Promise.all([
      supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("table_id", id)
        .is("paid_at", null)
        .neq("status", "cancelado")
        .order("id"),
      supabase.from("waiter_calls").select("*").eq("table_id", id).eq("status", "pendiente"),
    ]);
    if (!o.error) setOrders(o.data as Order[]);
    if (!c.error) setCalls(c.data as WaiterCall[]);
  }, [id]);

  useLiveRefresh(["orders", "waiter_calls"], loadOrders, !!profile);

  const change = (key: string, delta: number) =>
    setCart((c) => {
      const q = Math.max(0, Math.min(50, (c[key] ?? 0) + delta));
      const next = { ...c, [key]: q };
      if (q === 0) delete next[key];
      return next;
    });

  /** Pasa la línea entre "para comer aquí" y "para llevar" (se juntan si ya existía la otra) */
  const toggleToGo = (l: CartLine) =>
    setCart((c) => {
      const next = { ...c };
      delete next[l.key];
      const target = cartKey(l.product.id, !l.toGo);
      next[target] = Math.min(50, (next[target] ?? 0) + l.quantity);
      return next;
    });

  async function sendOrder() {
    setSending(true);
    const { error } = await supabase.rpc("staff_create_order", { p_table_id: id, p_items: cartItems(cart, products), p_notes: notes });
    setSending(false);
    if (error) {
      show(errorText(error), "error");
      return;
    }
    setCart({});
    setNotes("");
    setTicketOpen(false);
    setTab("cuenta");
    show("Enviado a cocina");
    void loadOrders();
  }

  async function setStatus(o: Order, status: "entregado" | "cancelado") {
    const { error } = await supabase.rpc("set_order_status", { p_order_id: o.id, p_status: status });
    if (error) show(errorText(error), "error");
    else show(status === "entregado" ? `Ronda ${o.round} entregada` : `Ronda ${o.round} cancelada`);
    void loadOrders();
  }

  async function attend(callId: number) {
    const { error } = await supabase.rpc("attend_call", { p_call_id: callId });
    if (error) show(errorText(error), "error");
    else show("Le avisamos al cliente que vas en camino");
    void loadOrders();
  }

  async function closeAccount(method: PaymentMethod) {
    setPaying(true);
    const { data, error } = await supabase.rpc("close_table_account", { p_table_id: id, p_payment_method: method });
    setPaying(false);
    if (error) {
      show(errorText(error), "error");
      return;
    }
    setPayOpen(false);
    show(`Cuenta cobrada: ${money(data as number)} en ${PAYMENT_LABEL[method].toLowerCase()}`);
    setTimeout(() => router.push("/mesero"), 1200);
  }

  if (!profile || !table) return <StaffLoading />;

  const count = cartCount(cart);
  const draftTotal = cartTotal(cart, products);
  const tableTotal = orders.reduce((s, o) => s + Number(o.total), 0);
  const pendingDelivery = orders.filter((o) => o.status !== "entregado").length;

  // La cuenta junta todo lo que pidió la mesa, sin importar en qué ronda se envió
  const bill = new Map<string, { name: string; toGo: boolean; quantity: number; subtotal: number }>();
  for (const o of orders)
    for (const i of o.order_items ?? []) {
      const k = `${i.product_name}|${i.to_go}|${i.unit_price}`;
      const line = bill.get(k) ?? { name: i.product_name, toGo: i.to_go, quantity: 0, subtotal: 0 };
      line.quantity += i.quantity;
      line.subtotal += Number(i.subtotal);
      bill.set(k, line);
    }
  const billLines = [...bill.values()];
  const hereLines = billLines.filter((l) => !l.toGo);
  const toGoLines = billLines.filter((l) => l.toGo);

  return (
    <div className="staff-app flex min-h-dvh flex-1 flex-col bg-night text-white">
      <Flash flash={flash} />
      <StaffHeader profile={profile} withSound dark />

      <div className="mx-auto w-full max-w-3xl px-4 pt-2">
        <div className="flex items-center gap-3">
          <Link
            href="/mesero"
            aria-label="Volver a las mesas"
            className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-panel ring-1 ring-line transition duration-300 ease-soft hover:bg-raised active:scale-[0.98]"
          >
            <ArrowLeft size={18} weight="bold" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="heading-4">Mesa {table.number}</h1>
            <p className="caption-5 text-white/50">{table.seats} puestos</p>
          </div>
          {tableTotal > 0 && (
            <div className="text-right">
              <p className="caption-5 text-white/50">Cuenta</p>
              <p className="title-1 tabular-nums">{money(tableTotal)}</p>
            </div>
          )}
        </div>

        {calls.length > 0 && (
          <div className="mt-4 space-y-3">
            {calls.map((c) => (
              <CallAlert key={c.id} call={c} now={now} onAttend={() => attend(c.id)} />
            ))}
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 rounded-2xl bg-panel p-1 ring-1 ring-line" role="tablist">
          {(
            [
              ["pedido", "Tomar pedido"],
              ["cuenta", orders.length > 0 ? `Cuenta · ${orders.length} ${orders.length === 1 ? "ronda" : "rondas"}` : "Cuenta"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`focus-ring button-sm rounded-xl px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                tab === key ? "bg-white text-night" : "text-white/60 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-32 pt-4">
        {tab === "pedido" ? (
          <MenuPicker categories={categories} products={products} cart={cart} onChange={change} />
        ) : orders.length === 0 ? (
          <div className="rounded-3xl bg-panel p-6 text-center ring-1 ring-line">
            <Receipt size={32} weight="bold" className="mx-auto text-white/40" aria-hidden />
            <p className="title-3 mt-3">La mesa aún no ha pedido nada</p>
            <p className="body-6 mt-1 text-white/60">Toma el pedido y aquí verás la cuenta con todo lo que se envió a cocina.</p>
            <button
              type="button"
              onClick={() => setTab("pedido")}
              className="focus-ring button-md mt-4 rounded-xl bg-brand-500 px-3 py-2 transition duration-300 ease-soft hover:bg-brand-600 active:scale-[0.98]"
            >
              Tomar pedido
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            <section aria-labelledby="cuenta" className="rounded-3xl bg-panel p-4 ring-1 ring-line">
              <h2 id="cuenta" className="heading-6">
                Cuenta de la Mesa {table.number}
              </h2>
              <p className="caption-5 mb-4 text-white/50">Todo lo que pidió la mesa, en una sola cuenta</p>
              <BillList lines={hereLines} />
              {toGoLines.length > 0 && (
                <>
                  <h3 className="caption-3 mb-2 mt-4 flex items-center gap-2 uppercase tracking-widest text-sky-300">
                    <Bag size={14} weight="bold" aria-hidden /> Para llevar
                  </h3>
                  <BillList lines={toGoLines} />
                </>
              )}
              <div className="mt-4 flex items-center justify-between rounded-2xl bg-raised p-3">
                <span className="title-2">Total</span>
                <span className="heading-4 tabular-nums">{money(tableTotal)}</span>
              </div>
              <button
                type="button"
                onClick={() => setPayOpen(true)}
                className="focus-ring button-lg mt-3 flex w-full items-center justify-center rounded-2xl bg-white px-3 py-4 text-night transition duration-300 ease-soft hover:bg-white/90 active:scale-[0.98]"
              >
                Cobrar y cerrar mesa
              </button>
            </section>

            <section aria-labelledby="rondas" className="space-y-3">
              <div>
                <h2 id="rondas" className="heading-6">
                  Rondas enviadas a cocina
                </h2>
                <p className="caption-5 text-white/50">Cada vez que agregas algo se envía como una ronda nueva</p>
              </div>
              {orders.map((o) => (
                <article key={o.id} className="rounded-3xl bg-panel p-4 ring-1 ring-line">
                  <div className="flex items-center gap-2">
                    <span className="title-2">Ronda {o.round}</span>
                    <span className="caption-5 text-white/50">{clock(o.created_at)}</span>
                    <span className={`caption-3 ml-auto rounded-full px-2 py-1 ${ROUND_STYLE[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                  </div>
                  <ul className="mt-2 space-y-1">
                    {o.order_items?.map((i) => (
                      <li key={i.id} className="body-6 flex items-center gap-2 text-white/80">
                        <span className="body-4 tabular-nums text-white">{i.quantity}×</span>
                        <span className="min-w-0 flex-1">{i.product_name}</span>
                        {i.to_go && (
                          <span className="caption-3 flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-sky-300">
                            <Bag size={12} weight="bold" aria-hidden /> Llevar
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  {o.notes && (
                    <p className="body-6 mt-3 flex items-start gap-2 rounded-xl bg-amber-500/10 p-2 text-amber-200">
                      <Note size={16} weight="bold" className="mt-0.5 shrink-0" aria-hidden /> {o.notes}
                    </p>
                  )}
                  {o.status !== "entregado" && (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setStatus(o, "entregado")}
                        className={`focus-ring button-sm flex-1 rounded-xl px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                          o.status === "listo" ? "bg-emerald-500 text-night hover:bg-emerald-400" : "bg-raised ring-1 ring-line hover:bg-line"
                        }`}
                      >
                        Ya lo entregué
                      </button>
                      {o.status === "nuevo" && (
                        <button
                          type="button"
                          onClick={() => setStatus(o, "cancelado")}
                          className="focus-ring button-sm rounded-xl px-3 py-2 text-red-300 ring-1 ring-line transition duration-300 ease-soft hover:bg-red-500/10 active:scale-[0.98]"
                        >
                          Cancelar ronda
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </section>
          </div>
        )}
      </main>

      {tab === "pedido" && count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 bg-night/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <button
            type="button"
            onClick={() => setTicketOpen(true)}
            className="focus-ring button-lg animate-fade-up mx-auto flex w-full max-w-3xl items-center justify-between rounded-2xl bg-brand-500 px-4 py-4 transition duration-300 ease-soft hover:bg-brand-600 active:scale-[0.98]"
          >
            <span>
              Revisar pedido <span className="tabular-nums">({count})</span>
            </span>
            <span className="tabular-nums">{money(draftTotal)}</span>
          </button>
        </div>
      )}

      <Sheet open={ticketOpen} onClose={() => setTicketOpen(false)} title={`Pedido · Mesa ${table.number}`}>
        <OrderTicket
          cart={cart}
          products={products}
          notes={notes}
          onNotes={setNotes}
          onChange={change}
          onToggleToGo={toggleToGo}
          onSubmit={sendOrder}
          onClear={() => {
            setCart({});
            setTicketOpen(false);
          }}
          sending={sending}
        />
      </Sheet>

      <Sheet open={payOpen} onClose={() => !paying && setPayOpen(false)} title={`Cobrar Mesa ${table.number}`}>
        <div className="mb-6 text-center">
          <p className="caption-2 text-white/60">Total a cobrar</p>
          <p className="heading-3 tabular-nums">{money(tableTotal)}</p>
          {pendingDelivery > 0 && (
            <p className="body-6 mt-3 rounded-xl bg-amber-500/10 p-3 text-amber-200">
              {pendingDelivery === 1 ? "Hay 1 ronda sin entregar." : `Hay ${pendingDelivery} rondas sin entregar.`} Al cobrar se marcan como entregadas.
            </p>
          )}
        </div>
        <p className="title-3 mb-2">¿Cómo paga el cliente?</p>
        <div className="grid gap-2">
          {(Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((m) => {
            const Icon = PAY_ICON[m];
            return (
              <button
                key={m}
                type="button"
                disabled={paying}
                onClick={() => closeAccount(m)}
                className="focus-ring button-lg flex items-center gap-3 rounded-2xl bg-raised px-4 py-4 ring-1 ring-line transition duration-300 ease-soft hover:bg-line active:scale-[0.98] disabled:opacity-60"
              >
                <Icon size={22} weight="bold" aria-hidden /> {PAYMENT_LABEL[m]}
              </button>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}

function BillList({ lines }: { lines: { name: string; quantity: number; subtotal: number }[] }) {
  if (lines.length === 0) return null;
  return (
    <ul className="space-y-2">
      {lines.map((l, i) => (
        <li key={`${l.name}-${i}`} className="body-3 flex items-baseline gap-2">
          <span className="body-1 w-8 shrink-0 tabular-nums">{l.quantity}×</span>
          <span className="min-w-0 flex-1 text-white/80">{l.name}</span>
          <span className="tabular-nums">{money(l.subtotal)}</span>
        </li>
      ))}
    </ul>
  );
}
