"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { QrCode } from "@phosphor-icons/react";
import { supabase } from "@/lib/supabase";
import { CustomerHome, type TableInfo } from "@/components/landing/CustomerHome";

/**
 * Lo que abre el QR de la mesa: el mismo inicio de la carta, pero ya sabiendo
 * en qué mesa está el cliente. Sin registro ni inicio de sesión.
 */
export function CustomerView() {
  const { token } = useParams<{ token: string }>();
  const [table, setTable] = useState<TableInfo | null | "invalid">(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.rpc("get_table_by_token", { p_token: token });
      const info = (data as { number: number }[] | null)?.[0];
      setTable(info ? { token, number: info.number } : "invalid");
    })();
  }, [token]);

  if (table === null)
    return (
      <main className="client-app flex flex-1 items-center justify-center bg-night">
        <div className="h-8 w-40 animate-pulse rounded-full bg-panel" aria-label="Abriendo la carta" />
      </main>
    );

  if (table === "invalid")
    return (
      <main className="client-app flex flex-1 flex-col items-center justify-center bg-night px-4 text-center text-white">
        <QrCode size={48} className="text-brand-500" aria-hidden />
        <h1 className="heading-5 mt-4">Este código QR no es válido</h1>
        <p className="body-3 mt-2 max-w-sm text-white/60">Puede que lo hayan cambiado. Pide ayuda al mesero y te atendemos en tu mesa.</p>
      </main>
    );

  return <CustomerHome table={table} />;
}
