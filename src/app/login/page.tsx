"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { errorText, supabase } from "@/lib/supabase";
import { homeFor } from "@/lib/format";
import type { Profile } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      const { data: profile } = await supabase
        .from("profiles")
        .select("id, full_name, role, active")
        .eq("id", data.user.id)
        .maybeSingle<Profile>();
      if (!profile || !profile.active) {
        await supabase.auth.signOut();
        throw new Error("Tu usuario está desactivado. Habla con el administrador.");
      }
      router.replace(homeFor(profile.role));
      // Next conserva esta pantalla en memoria: al cerrar sesión debe volver lista para ingresar otra vez
      setPassword("");
      setLoading(false);
    } catch (err) {
      setError(errorText(err));
      setLoading(false);
    }
  }

  const field =
    "body-3 mt-2 w-full rounded-xl bg-raised px-4 py-3 text-white outline-none transition duration-300 ease-soft placeholder:text-white/30 focus:ring-2 focus:ring-brand-500";

  return (
    <main className="staff-app flex min-h-dvh flex-1 items-center justify-center px-4 py-12 text-white">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link href="/" className="focus-ring inline-block rounded">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo fijo */}
            <img src="/logo-dkatty.webp" alt="D’Katty Restaurant" className="mx-auto w-56" />
          </Link>
          <h1 className="body-6 mt-2 text-white/50">Ingreso del personal</h1>
        </div>
        <div className="space-y-4">
          <label className="caption-1 block text-white/70">
            Correo
            <input
              className={field}
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="caption-1 block text-white/70">
            Contraseña
            <input
              className={field}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="body-6 text-red-300">
            {error}
          </p>
        )}
        <button
          className="focus-ring button-md w-full rounded-xl bg-white px-3 py-3 text-night transition duration-300 ease-soft hover:bg-white/90 active:scale-[0.98] disabled:opacity-50"
          disabled={loading}
        >
          {loading ? "Ingresando…" : "Ingresar"}
        </button>
      </form>
    </main>
  );
}
