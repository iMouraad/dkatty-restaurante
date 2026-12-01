"use client";

import { HandWaving, Receipt } from "@phosphor-icons/react";
import { minutesSince, timeAgo } from "@/lib/format";
import type { WaiterCall } from "@/lib/types";

/** Minutos sin atender a partir de los cuales el aviso se marca como atrasado */
export const LATE_MINUTES = 10;

/**
 * Aviso de una mesa que llama al mesero o pide la cuenta.
 * Rojo y con la mano moviéndose para que se note. Un solo botón: "Voy en camino".
 */
export function CallAlert({
  call,
  now,
  tableNumber,
  onAttend,
  busy = false,
}: {
  call: WaiterCall;
  now: number;
  /** Si se pasa, el título dice "Mesa N ..." */
  tableNumber?: number | string;
  onAttend: () => void;
  busy?: boolean;
}) {
  const bill = call.type === "cuenta";
  const Icon = bill ? Receipt : HandWaving;
  const waitedMin = (now - new Date(call.created_at).getTime()) / 60000;
  const late = waitedMin >= LATE_MINUTES;
  // Si el cliente tocó otra vez el timbre más de un minuto después del primer aviso
  const calledAgain = new Date(call.last_called_at).getTime() - new Date(call.created_at).getTime() > 60000;

  const what = bill ? "pide la cuenta" : "te llama";
  const title = tableNumber !== undefined ? `Mesa ${tableNumber} ${what}` : bill ? "Pide la cuenta" : "Te llama";

  return (
    <div role="alert" className="animate-fade-up rounded-3xl bg-panel p-4 text-white ring-2 ring-red-500">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-red-400">
          <Icon size={22} weight="fill" aria-hidden className="animate-wave" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="title-1">{title}</div>
          <div className="caption-5 flex flex-wrap items-center gap-x-2 text-white/50">
            <span>{minutesSince(call.created_at, now) < 1 ? "Recién llamó" : `Esperando ${timeAgo(call.created_at, now).replace(/^hace /, "")}`}</span>
            {late && <span className="caption-3 text-red-400">Atrasado</span>}
            {calledAgain && <span className="caption-3 text-red-300">Volvió a llamar</span>}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onAttend}
        disabled={busy}
        className="focus-ring button-md mt-4 flex w-full items-center justify-center rounded-lg bg-red-500 px-3 py-3 text-white transition duration-300 ease-soft hover:bg-red-600 active:scale-[0.98] disabled:opacity-60"
      >
        {busy ? "Avisando…" : "Voy en camino"}
      </button>
    </div>
  );
}
