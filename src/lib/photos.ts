import { supabase } from "./supabase";

const BUCKET = "carta";
const MAX_SIDE = 1200;

/** Achica la foto en el navegador (máx. 1200 px, WebP) para que la carta cargue rápido en el celular. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", 0.82));
  if (!blob) throw new Error("No se pudo procesar la imagen");
  return blob;
}

/** Sube la foto de un producto y devuelve su dirección pública. */
export async function uploadProductPhoto(productId: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("El archivo no es una imagen");
  const blob = await shrink(file);
  const path = `productos/${productId}-${Date.now()}.webp`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/webp", upsert: false });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Borra una foto anterior del almacenamiento (si es nuestra). No falla si ya no existe. */
export async function removeProductPhoto(url: string | null) {
  if (!url) return;
  const marker = `/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i === -1) return;
  await supabase.storage.from(BUCKET).remove([url.slice(i + marker.length)]);
}

/** "a, b, c" → ["a", "b", "c"] */
export function ingredientList(text: string | null): string[] {
  return (text ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
