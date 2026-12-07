/** Logo de D’Katty en blanco, con fondo transparente. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- archivo fijo y liviano
    <img src="/logo-dkatty.webp" alt="D’Katty Restaurant" className={className} />
  );
}
