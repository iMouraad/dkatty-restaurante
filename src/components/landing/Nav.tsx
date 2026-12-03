"use client";

import { useEffect, useState } from "react";
import { ShoppingCart } from "@phosphor-icons/react";

const LINKS = [
  { href: "#carta", label: "Carta" },
  { href: "#como-pedir", label: "Cómo pedir" },
  { href: "#preguntas", label: "Preguntas" },
];

/** Barra flotante del inicio: logo, secciones y carrito. */
export function Nav({
  count,
  onCart,
  tableNumber,
  ordersCount = 0,
  onOrders,
}: {
  count: number;
  onCart: () => void;
  /** Número de mesa cuando el cliente entró por el QR */
  tableNumber?: number;
  ordersCount?: number;
  onOrders?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");

  // Marca en la barra la sección que se está viendo
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(`#${e.target.id}`);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    LINKS.forEach((l) => {
      const el = document.querySelector(l.href);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 top-3 z-40 mx-auto flex w-fit max-w-[calc(100%-24px)] items-center gap-2 rounded-full bg-deep/70 p-1 pl-4 ring-1 ring-white/10 backdrop-blur-xl"
      >
        <a href="#inicio" className="focus-ring title-2 mr-2 rounded-full font-semibold text-brand-500">
          D’Katty
        </a>
        {tableNumber !== undefined && (
          <span className="caption-3 whitespace-nowrap rounded-full bg-brand-500/15 px-2 py-1 text-brand-500 ring-1 ring-brand-500/40">
            Mesa {tableNumber}
          </span>
        )}
        <ul className="hidden items-center gap-1 sm:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                aria-current={active === l.href ? "true" : undefined}
                className={`focus-ring button-sm block rounded-full px-3 py-2 transition-colors duration-300 ease-soft ${
                  active === l.href ? "bg-white/10 text-white" : "text-white/60 hover:text-white"
                }`}
              >
                {l.label}
              </a>
            </li>
          ))}
          {onOrders && (
            <li>
              <button
                type="button"
                onClick={onOrders}
                className="focus-ring button-sm block rounded-full px-3 py-2 text-white/60 transition-colors duration-300 ease-soft hover:text-white"
              >
                Mis pedidos{ordersCount ? ` (${ordersCount})` : ""}
              </button>
            </li>
          )}
        </ul>
        <button
          type="button"
          onClick={onCart}
          className="focus-ring button-sm relative flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-white transition duration-300 ease-soft hover:bg-white/15 active:scale-[0.98]"
          aria-label={`Ver carrito, ${count} productos`}
        >
          <ShoppingCart size={20} weight="bold" aria-hidden />
          <span className="hidden sm:inline">Carrito</span>
          {count > 0 && (
            <span className="caption-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 tabular-nums">{count}</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="focus-ring relative flex h-10 w-10 items-center justify-center rounded-full text-white sm:hidden"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
        >
          <span
            className={`absolute h-0.5 w-4 rounded-full bg-current transition-transform duration-500 ease-soft ${
              open ? "rotate-45" : "-translate-y-1"
            }`}
          />
          <span
            className={`absolute h-0.5 w-4 rounded-full bg-current transition-transform duration-500 ease-soft ${
              open ? "-rotate-45" : "translate-y-1"
            }`}
          />
        </button>
      </nav>

      {/* Menú del celular: panel a pantalla completa */}
      <div
        className={`fixed inset-0 z-35 bg-night/95 backdrop-blur-2xl transition-opacity duration-500 ease-soft sm:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden={!open}
      >
        <ul className="flex h-full flex-col justify-center gap-6 px-8">
          {LINKS.map((l, i) => (
            <li
              key={l.href}
              className={`transition duration-500 ease-soft ${open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
              style={{ transitionDelay: open ? `${Math.min(i * 60, 400)}ms` : "0ms" }}
            >
              <a
                href={l.href}
                tabIndex={open ? 0 : -1}
                onClick={() => setOpen(false)}
                aria-current={active === l.href ? "true" : undefined}
                className={`focus-ring heading-4 rounded-lg ${active === l.href ? "text-brand-500" : "text-white"}`}
              >
                {l.label}
              </a>
            </li>
          ))}
          {onOrders && (
            <li
              className={`transition duration-500 ease-soft ${open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
              style={{ transitionDelay: open ? `${Math.min(LINKS.length * 60, 400)}ms` : "0ms" }}
            >
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={() => {
                  setOpen(false);
                  onOrders();
                }}
                className="focus-ring heading-4 rounded-lg text-white"
              >
                Mis pedidos{ordersCount ? ` (${ordersCount})` : ""}
              </button>
            </li>
          )}
        </ul>
      </div>
    </>
  );
}
