import { BellRing, House, Store } from "lucide-react";
import type { CSSProperties } from "react";

/**
 * Ilustración del reparto para la portada: el logo de Platón rueda del local a la casa con el
 * paquete y toca el timbre. Con "reducir movimiento" queda quieta, ya en la puerta.
 */
export function DeliveryPreview() {
  return (
    <div aria-hidden="true" className="rounded-3xl border bg-muted/40 p-5 sm:p-6">
      <div className="relative h-60" style={{ "--reparto-logo": "5rem" } as CSSProperties}>
        {/* el local y la casa */}
        <div className="absolute bottom-0 left-0 grid justify-items-center gap-1.5">
          <span className="grid size-20 place-items-center rounded-3xl border bg-card shadow-sm">
            <Store className="size-9" />
          </span>
          <span className="text-sm text-muted-foreground">Tu local</span>
        </div>
        <div className="absolute right-0 bottom-0 grid justify-items-center gap-1.5">
          <span className="relative grid size-20 place-items-center rounded-3xl border bg-card shadow-sm">
            <House className="size-9" />
            <BellRing className="animate-reparto-campana absolute -top-2.5 -right-2.5 size-7 rounded-full bg-warning p-1 text-[#16181d]" />
          </span>
          <span className="text-sm text-muted-foreground">Tu cliente</span>
        </div>
        <span className="animate-reparto-timbre absolute top-6 right-0 rounded-full bg-warning px-4 py-1.5 font-bold text-[#16181d] opacity-0 motion-reduce:opacity-100">
          ¡Ding dong!
        </span>

        {/* el camino, entre el local y la casa */}
        <div className="absolute inset-x-24 bottom-[4.25rem] border-t-4 border-dashed border-border" />

        {/* el logo repartidor, con el paquete arriba (viaja por el camino) */}
        <div className="absolute inset-x-24 bottom-[4.75rem] h-36">
          <div className="animate-reparto-viaje absolute bottom-0 left-[calc(100%-var(--reparto-logo))] w-(--reparto-logo) motion-safe:left-0">
            <div className="mx-auto mb-1 h-9 w-14 rounded-lg bg-[#d9b38c] shadow-sm">
              <div className="mt-3 h-2.5 bg-primary" />
            </div>
            <svg viewBox="0 0 100 100" className="mx-auto size-20 overflow-visible text-foreground">
              <circle
                cx="50"
                cy="50"
                r="41"
                fill="var(--background)"
                stroke="currentColor"
                strokeWidth="9"
              />
              {/* La línea gira alrededor del centro del plato: así parece una rueda. */}
              <g
                className="animate-reparto-giro"
                style={{ transformBox: "view-box", transformOrigin: "50px 50px" }}
              >
                <polyline
                  points="27,65 41,52 53,59 64,44"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
              <circle cx="69" cy="38" r="10" fill="#E8492F" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
