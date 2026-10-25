import { Users } from "lucide-react";
import { TABLE_STATUS } from "@/lib/tables";
import type { TableStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

// Un salón de ejemplo, con los mismos colores y textos que el panel (lib/tables.ts).
const MESAS: {
  name: string;
  seats: number;
  status: TableStatus | null;
  note: string;
  urgent?: boolean;
}[] = [
  { name: "1", seats: 2, status: null, note: "" },
  { name: "2", seats: 2, status: "SEATED", note: "Sin atender · 6 min", urgent: true },
  { name: "3", seats: 4, status: "BILL_REQUESTED", note: "$ 64.000 · 2 pedidos" },
  { name: "4", seats: 4, status: "ATTENDED", note: "Hace 3 min" },
  { name: "5", seats: 4, status: "SERVED", note: "$ 30.200" },
  { name: "6", seats: 6, status: "ORDERED", note: "$ 74.000 · en cocina" },
];

/** Vista previa del salón en vivo para la portada (no es interactiva). */
export function SalonPreview() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-2 gap-3 rounded-3xl border bg-muted/40 p-4 sm:grid-cols-3 sm:p-5"
    >
      {MESAS.map((mesa) => {
        const status = mesa.status ? TABLE_STATUS[mesa.status] : null;
        return (
          <div
            key={mesa.name}
            className={cn(
              "flex min-h-32 flex-col gap-2 rounded-2xl border-2 p-3",
              status ? cn("bg-card", status.border) : "border-dashed bg-card/40",
              mesa.urgent && "ring-2 ring-destructive ring-offset-2 ring-offset-background",
            )}
          >
            <div className="flex items-start justify-between">
              <span className="font-display text-3xl leading-none">{mesa.name}</span>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="size-3.5" />
                {mesa.seats}
              </span>
            </div>
            {status ? (
              <>
                <span
                  className={cn(
                    "w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    status.badge,
                  )}
                >
                  {status.label}
                </span>
                <span
                  className={cn(
                    "text-xs",
                    mesa.urgent ? "font-semibold text-destructive" : "text-muted-foreground",
                  )}
                >
                  {mesa.note}
                </span>
              </>
            ) : (
              <span className="text-sm text-muted-foreground">Libre</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
