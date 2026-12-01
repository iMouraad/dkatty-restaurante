import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-night px-4 py-24 text-center text-white">
      <p className="caption-3 uppercase tracking-widest text-brand-500">Error 404</p>
      <h1 className="heading-4 text-hero mx-auto mt-4 max-w-[680px] sm:heading-2">Este plato no está en la carta</h1>
      <p className="body-3 mx-auto mt-4 max-w-[680px] text-white/60">
        La página que buscas no existe o cambió de dirección. Si escaneaste un QR, pide ayuda al mesero.
      </p>
      <Link
        href="/"
        className="focus-ring button-md mt-8 rounded-full bg-brand-500 px-3 py-2 transition duration-300 ease-soft hover:bg-brand-600 active:scale-[0.98]"
      >
        Volver al inicio
      </Link>
    </main>
  );
}
