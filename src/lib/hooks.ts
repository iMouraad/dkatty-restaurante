"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "./supabase";
import { homeFor } from "./format";
import type { Profile, Role } from "./types";

/** Comprueba la sesión del personal y su rol. Si no corresponde, redirige. */
export function useStaff(allowed: Role[]): Profile | null {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const allowedKey = allowed.join(",");

  useEffect(() => {
    let alive = true;
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/login");
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, role, active")
        .eq("id", session.user.id)
        .maybeSingle<Profile>();
      if (!alive) return;
      if (!data || !data.active) {
        await supabase.auth.signOut();
        router.replace("/login?e=inactivo");
        return;
      }
      if (!allowedKey.split(",").includes(data.role)) {
        router.replace(homeFor(data.role));
        return;
      }
      setProfile(data);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") router.replace("/login");
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [router, allowedKey]);

  return profile;
}

/**
 * Escucha cambios en tiempo real de las tablas indicadas y llama a `onChange`.
 * Además refresca cada `pollMs` y al volver a la pestaña, por si se corta la conexión.
 */
export function useLiveRefresh(tables: string[], onChange: () => void, enabled: boolean, pollMs = 30000) {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  const key = tables.join(",");

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fire = () => {
      clearTimeout(timer);
      timer = setTimeout(() => cb.current(), 200);
    };
    const channel = supabase.channel(`live-${key}-${Math.random().toString(36).slice(2)}`);
    for (const table of key.split(",")) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, fire);
    }
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") fire();
    });

    const poll = setInterval(fire, pollMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") fire();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [key, enabled, pollMs]);
}

/** Re-render periódico para que los "hace X min" se actualicen solos. */
export function useNow(intervalMs = 30000): number {
  // Empieza en 0 (no se puede leer la hora durante el prerender) y se fija al montar
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** Mensaje flotante simple. */
export function useFlash() {
  const [flash, setFlash] = useState<{ text: string; kind: "ok" | "error" } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    clearTimeout(timer.current);
    setFlash({ text, kind });
    timer.current = setTimeout(() => setFlash(null), kind === "error" ? 5000 : 3000);
  }, []);
  return { flash, show };
}

/** Lo que se cobra por la tarrina de cada plato para llevar (lo cambia el administrador). */
export function useToGoFee(): number {
  const [fee, setFee] = useState(0);
  useEffect(() => {
    let alive = true;
    void supabase
      .from("settings")
      .select("to_go_fee")
      .maybeSingle()
      .then(({ data }) => {
        if (alive && data) setFee(Number(data.to_go_fee));
      });
    return () => {
      alive = false;
    };
  }, []);
  return fee;
}
