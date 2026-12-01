import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error(
    "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local",
  );
}

// Un solo cliente para toda la app. La seguridad real está en la base de datos
// (RLS + funciones), así que este cliente solo usa la clave pública.
export const supabase = createClient(url, key);

export function errorText(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) {
    const m = String((e as { message: unknown }).message);
    if (m.includes("Invalid login credentials")) return "Correo o contraseña incorrectos";
    if (m.includes("Failed to fetch")) return "Sin conexión. Revisa el internet e intenta de nuevo.";
    return m;
  }
  return "Ocurrió un error inesperado";
}
