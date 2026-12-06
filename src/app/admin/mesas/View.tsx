"use client";

import { Printer, Warning } from "@phosphor-icons/react";
import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { errorText, supabase } from "@/lib/supabase";
import { useFlash } from "@/lib/hooks";
import type { DiningTable } from "@/lib/types";
import { Flash, Loading } from "@/components/ui";

const BASE_KEY = "dkatty-qr-base";

/**
 * Cada mesa tiene un código secreto (qr_token). El QR solo guarda la dirección
 * https://<tu-dominio>/mesa/<codigo>. Al escanearlo, el celular abre la carta de esa mesa.
 */
export default function AdminMesas() {
  const { flash, show } = useFlash();
  const [tables, setTables] = useState<DiningTable[] | null>(null);
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [base, setBase] = useState("");
  const [newNumber, setNewNumber] = useState("");
  const [newSeats, setNewSeats] = useState("4");

  useEffect(() => {
    let saved = "";
    try {
      saved = localStorage.getItem(BASE_KEY) ?? "";
    } catch {
      /* sin almacenamiento */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBase(saved || window.location.origin);
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("dining_tables").select("*").order("number");
    if (error) return show(errorText(error), "error");
    setTables(data as DiningTable[]);
  }, [show]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const urlFor = useCallback((t: DiningTable) => `${base.replace(/\/+$/, "")}/mesa/${t.qr_token}`, [base]);

  // Genera las imágenes QR cada vez que cambian las mesas o la dirección base
  useEffect(() => {
    if (!tables || !base) return;
    let alive = true;
    Promise.all(
      tables.map(async (t) => [t.id, await QRCode.toDataURL(urlFor(t), { width: 600, margin: 2, errorCorrectionLevel: "M" })] as const),
    ).then((entries) => {
      if (alive) setQrs(Object.fromEntries(entries));
    });
    return () => {
      alive = false;
    };
  }, [tables, base, urlFor]);

  function saveBase(v: string) {
    setBase(v);
    try {
      localStorage.setItem(BASE_KEY, v);
    } catch {
      /* sin almacenamiento */
    }
  }

  async function addTable() {
    const number = parseInt(newNumber, 10);
    const seats = parseInt(newSeats, 10) || 4;
    if (!number || number < 1) return show("Escribe un número de mesa válido", "error");
    const { error } = await supabase.from("dining_tables").insert({ number, name: `Mesa ${number}`, seats });
    if (error) return show(error.code === "23505" ? "Ya existe una mesa con ese número" : errorText(error), "error");
    setNewNumber("");
    show(`Mesa ${number} creada`);
    void load();
  }

  async function regenerate(t: DiningTable) {
    if (!confirm(`¿Generar un QR nuevo para la Mesa ${t.number}? El QR impreso actual dejará de funcionar.`)) return;
    const token = crypto.randomUUID().replaceAll("-", "");
    const { error } = await supabase.from("dining_tables").update({ qr_token: token }).eq("id", t.id);
    if (error) return show(errorText(error), "error");
    show(`QR de la Mesa ${t.number} renovado. Vuelve a imprimirlo.`);
    void load();
  }

  async function toggle(t: DiningTable) {
    const { error } = await supabase.from("dining_tables").update({ active: !t.active }).eq("id", t.id);
    if (error) return show(errorText(error), "error");
    void load();
  }

  async function updateSeats(t: DiningTable) {
    const v = prompt(`Puestos de la Mesa ${t.number}`, String(t.seats));
    const seats = parseInt(v ?? "", 10);
    if (!seats || seats < 1) return;
    const { error } = await supabase.from("dining_tables").update({ seats }).eq("id", t.id);
    if (error) return show(errorText(error), "error");
    void load();
  }

  function download(t: DiningTable) {
    const a = document.createElement("a");
    a.href = qrs[t.id];
    a.download = `QR-Mesa-${t.number}.png`;
    a.click();
  }

  if (!tables) return <Loading />;
  const isLocal = /localhost|127\.0\.0\.1/.test(base);

  return (
    <div className="space-y-6">
      <Flash flash={flash} />
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="text-2xl font-semibold">Mesas y códigos QR</h1>
        <button type="button" className="btn-dark" onClick={() => window.print()}>
          <Printer size={18} weight="bold" aria-hidden /> Imprimir todos los QR
        </button>
      </div>

      <section className="card space-y-2 p-4 print:hidden">
        <label className="block text-sm font-medium">
          Dirección de la app que llevan los QR
          <input className="input mt-1 font-mono text-sm" value={base} onChange={(e) => saveBase(e.target.value)} />
        </label>
        {isLocal ? (
          <p className="flex items-start gap-2 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-200">
            <Warning size={18} weight="bold" className="mt-0.5 shrink-0" aria-hidden />
            <span>
            Con <b>localhost</b> el QR solo funciona en esta computadora. Para probar con tu celular en el mismo wifi, cambia
            &quot;localhost&quot; por la IP de esta PC (ej. <code>http://192.168.1.50:3000</code>). Cuando la app esté publicada,
            pon aquí el dominio final y recién ahí imprime los QR.
            </span>
          </p>
        ) : (
          <p className="text-sm text-white/50">Imprime los QR cuando esta dirección sea la definitiva.</p>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-8">
        {tables.map((t) => (
          <article key={t.id} className={`card p-5 text-center print:break-inside-avoid print:shadow-none ${t.active ? "" : "opacity-50"}`}>
            <div className="text-sm font-semibold uppercase tracking-widest text-white/50">D’Katty</div>
            <div className="text-3xl font-semibold">Mesa {t.number}</div>
            {qrs[t.id] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrs[t.id]} alt={`Código QR de la Mesa ${t.number}`} className="mx-auto my-3 aspect-square w-full max-w-60" />
            ) : (
              <div className="mx-auto my-3 aspect-square w-full max-w-60 animate-pulse rounded-xl bg-raised" />
            )}
            <div className="text-sm font-medium">Escanea para ver la carta y pedir</div>
            <div className="mt-3 space-y-2 print:hidden">
              <a href={urlFor(t)} target="_blank" rel="noreferrer" className="block truncate text-xs text-brand-500 underline">
                {urlFor(t)}
              </a>
              <div className="text-xs text-white/50">
                {t.seats} puestos · {t.active ? "activa" : "desactivada"}
              </div>
              <div className="flex flex-wrap justify-center gap-1">
                <button type="button" className="btn-light px-3 py-1.5 text-xs" onClick={() => download(t)} disabled={!qrs[t.id]}>
                  Descargar PNG
                </button>
                <button type="button" className="btn-light px-3 py-1.5 text-xs" onClick={() => updateSeats(t)}>
                  Puestos
                </button>
                <button type="button" className="btn-light px-3 py-1.5 text-xs" onClick={() => regenerate(t)}>
                  Nuevo QR
                </button>
                <button type="button" className="btn-light px-3 py-1.5 text-xs" onClick={() => toggle(t)}>
                  {t.active ? "Desactivar" : "Activar"}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <section className="card flex flex-wrap items-end gap-2 p-4 print:hidden">
        <label className="w-32 text-sm font-medium">
          Nº de mesa
          <input className="input mt-1" inputMode="numeric" value={newNumber} onChange={(e) => setNewNumber(e.target.value)} />
        </label>
        <label className="w-32 text-sm font-medium">
          Puestos
          <input className="input mt-1" inputMode="numeric" value={newSeats} onChange={(e) => setNewSeats(e.target.value)} />
        </label>
        <button type="button" className="btn-dark" onClick={addTable}>
          + Agregar mesa
        </button>
      </section>
    </div>
  );
}
