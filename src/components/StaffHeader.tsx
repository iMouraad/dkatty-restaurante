"use client";

import { SignOut, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { homeFor, ROLE_LABEL } from "@/lib/format";
import { setSoundEnabled, soundEnabled } from "@/lib/sound";
import type { Profile } from "@/lib/types";
import { Logo } from "@/components/Logo";

/**
 * Barra superior del personal. Cada rol entra directo a lo suyo y no ve las
 * pantallas de los demás: el mesero sus mesas, la cocina sus pedidos y el
 * administrador la carta, las mesas con su QR y los usuarios.
 */
export function StaffHeader({ profile, withSound = false }: { profile: Profile; withSound?: boolean; dark?: boolean }) {
  const [sound, setSound] = useState(false);

  useEffect(() => {
    // Se lee después de montar porque localStorage no existe en el servidor
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSound(soundEnabled());
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-night/85 backdrop-blur-xl print:hidden">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        <Link href={homeFor(profile.role)} className="focus-ring flex min-w-0 items-center gap-3 rounded-lg">
          <Logo className="h-10 w-auto shrink-0" />
          <span className="caption-5 truncate text-white/50">
            {ROLE_LABEL[profile.role]} · {profile.full_name}
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          {withSound && (
            <button
              type="button"
              onClick={() => {
                setSoundEnabled(!sound);
                setSound(!sound);
              }}
              aria-pressed={sound}
              className={`focus-ring button-sm flex items-center gap-2 rounded-full px-3 py-2 transition duration-300 ease-soft active:scale-[0.98] ${
                sound ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500 text-night"
              }`}
            >
              {sound ? <SpeakerHigh size={16} weight="bold" aria-hidden /> : <SpeakerSlash size={16} weight="bold" aria-hidden />}
              <span>{sound ? "Sonido" : "Activar sonido"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void supabase.auth.signOut()}
            aria-label="Cerrar sesión"
            className="focus-ring flex h-10 w-10 items-center justify-center rounded-full bg-panel text-white/70 ring-1 ring-line transition duration-300 ease-soft hover:bg-raised hover:text-white active:scale-[0.98]"
          >
            <SignOut size={18} weight="bold" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  );
}
