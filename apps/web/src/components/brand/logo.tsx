import { cn } from "@/lib/utils";

// Pimentón fijo: el logo es de A Punto y no toma el color de acento de cada local.
const PIMENTON = "#E8492F";

/** Isotipo de A Punto: un plato visto desde arriba con una línea que termina en un punto. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" strokeWidth="9" />
      <polyline
        points="27,65 41,52 53,59 64,44"
        fill="none"
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="69" cy="38" r="10" fill={PIMENTON} />
    </svg>
  );
}

/** Logo completo: isotipo + "a punto." (o solo el isotipo con `compact`). */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-foreground", className)}>
      <LogoMark />
      {!compact && (
        <span className="text-[1.6rem] leading-none font-[750] tracking-[-0.045em]">
          a punto<span style={{ color: PIMENTON }}>.</span>
        </span>
      )}
    </span>
  );
}
