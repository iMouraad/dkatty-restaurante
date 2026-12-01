"use client";

import { useEffect, useRef } from "react";

/**
 * Frase grande que se ilumina palabra por palabra al bajar.
 * Cada palabra pasa de apagada a color completo cuando cruza la línea de activación.
 */
export function TaglineReveal({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const words = root.querySelectorAll<HTMLSpanElement>("[data-word]");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      words.forEach((w) => w.classList.add("opacity-100"));
      return;
    }
    // La línea de activación está al 60 % de la altura de la pantalla
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.classList.add("opacity-100");
            io.unobserve(e.target);
          }
      },
      { rootMargin: "0px 0px -40% 0px", threshold: 1 },
    );
    words.forEach((w) => io.observe(w));
    return () => io.disconnect();
  }, []);

  return (
    <p ref={ref} className="heading-4 mx-auto max-w-[680px] text-white sm:heading-2">
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.split(" ").map((word, wi) => (
            <span key={wi} data-word className="opacity-30 transition-opacity duration-500 ease-soft">
              {word}{" "}
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}
