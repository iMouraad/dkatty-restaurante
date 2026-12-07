import { supabase } from "./supabase";

const BUCKET = "carta";
// 2400 px: la carta muestra cada plato a pantalla completa y los celulares tienen
// pantallas de 3x (un iPhone 13 mide 1170 x 2532 píxeles reales). Con menos se ve borrosa.
const MAX_SIDE = 2400;

/** Achica la foto en el navegador (máx. 2400 px, WebP) para que la carta cargue rápido en el celular. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", 0.88));
  if (!blob) throw new Error("No se pudo procesar la imagen");
  return blob;
}

/** Sube la foto de un producto y devuelve su dirección pública. */
export function uploadProductPhoto(productId: string, file: File): Promise<string> {
  return uploadPhoto("productos", productId, file);
}

/** Sube la foto de portada de un tipo de comida y devuelve su dirección pública. */
export function uploadCategoryPhoto(categoryId: string, file: File): Promise<string> {
  return uploadPhoto("categorias", categoryId, file);
}

async function uploadPhoto(folder: string, id: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("El archivo no es una imagen");
  const blob = await shrink(file);
  const path = `${folder}/${id}-${Date.now()}.webp`;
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

/**
 * Revisa si la foto alcanza para verse nítida a pantalla completa en el celular.
 * Los celulares muestran 2 a 3 píxeles reales por punto, así que una foto de menos de
 * 1200 px de alto se estira y se ve pixelada. Devuelve el aviso, o null si está bien.
 */
export async function photoSizeWarning(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    bitmap.close();
    if (height >= 1200 && width >= 900) return null;
    return `Esta foto es pequeña (${width} × ${height} px) y en el celular se verá borrosa. Usa una de al menos 1200 px de alto, mejor vertical.`;
  } catch {
    return null;
  }
}

/** "a, b, c" → ["a", "b", "c"] */
export function ingredientList(text: string | null): string[] {
  return (text ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
