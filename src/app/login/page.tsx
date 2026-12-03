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

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <form onSubmit={onSubmit} className="card w-full max-w-sm space-y-4 p-6">
        <div className="text-center">
          <Link href="/" className="text-3xl font-black text-brand-600">
            D’Katty
          </Link>
          <h1 className="mt-1 text-stone-600">Ingreso del personal</h1>
        </div>
        <label className="block text-sm font-medium">
          Correo
          <input
            className="input mt-1"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block text-sm font-medium">
          Contraseña
          <input
            className="input mt-1"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? "Ingresando…" : "Ingresar"}
        </button>
      </form>
    </main>
  );
}
