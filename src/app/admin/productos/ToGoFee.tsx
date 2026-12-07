"use client";

import { Bag } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { errorText, supabase } from "@/lib/supabase";
import { money } from "@/lib/format";

/**
 * Precio de la tarrina. Se suma solo a cada plato que el mesero marca "para llevar".
 * Los pedidos ya enviados guardan el precio que tenían, así que cambiarlo no altera cuentas abiertas.
 */
export function ToGoFee({
  onSaved,
}: {
  onSaved: (text: string, kind?: "ok" | "error") => void;
}) {
  const [saved, setSaved] = useState<number | null>(null);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabase
      .from("settings")
      .select("to_go_fee")
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const fee = Number(data.to_go_fee);
        setSaved(fee);
        setValue(fee.toFixed(2));
      });
  }, []);

  const parsed = Number(value.replace(",", "."));
  const valid =
    value.trim() !== "" &&
    Number.isFinite(parsed) &&
    parsed >= 0 &&
    parsed <= 20;
  const changed =
    valid &&
    saved !== null &&
    Math.round(parsed * 100) !== Math.round(saved * 100);

  async function save() {
    if (!valid) return;
    setSaving(true);
    const fee = Math.round(parsed * 100) / 100;
    const { error } = await supabase
      .from("settings")
      .update({ to_go_fee: fee, updated_at: new Date().toISOString() })
      .eq("id", true);
    setSaving(false);
    if (error) return onSaved(errorText(error), "error");
    setSaved(fee);
    setValue(fee.toFixed(2));
    onSaved(
      fee > 0
        ? `Tarrina para llevar: ${money(fee)} por plato`
        : "La tarrina ya no se cobra",
    );
  }

  return (
    <section
      className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
      aria-labelledby="tarrina"
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
          <Bag size={24} weight="bold" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="tarrina" className="title-2">
            Tarrina para llevar
          </h2>
          <p className="caption-2 text-white/50">
            Se suma a cada plato que el mesero marca &quot;para llevar&quot;.
            Pon 0 si no se cobra.
          </p>
        </div>
      </div>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="relative flex-1 sm:flex-none">
          <span className="sr-only">Precio de la tarrina en dólares</span>
          <span className="body-3 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/50">
            $
          </span>
          <input
            className="input w-full pl-7 tabular-nums sm:w-28"
            inputMode="decimal"
            value={value}
            disabled={saved === null}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={!valid}
          />
        </label>
        <button
          type="submit"
          className="btn-primary"
          disabled={!changed || saving}
        >
          {saving ? "Guardando…" : "Guardar"}
        </button>
      </form>
    </section>
  );
}
