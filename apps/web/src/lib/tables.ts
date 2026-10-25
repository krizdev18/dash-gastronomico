import type { TableStatus } from "./types";

// Cómo se ve cada estado de una mesa en el panel. Las reglas (qué sigue, qué es urgente, la cuenta)
// las calcula la API con @dash/core; acá solo van los textos y los colores.

export const TABLE_STATUS: Record<
  TableStatus,
  {
    /** Cómo está la mesa. */
    label: string;
    /** El botón que lleva a este estado. */
    action: string;
    /** Clases del cartel del estado. */
    badge: string;
    /** Borde de la tarjeta. */
    border: string;
    /** Punto de color, para listas de estados. */
    dot: string;
  }
> = {
  SEATED: {
    label: "Llegó",
    action: "Llegaron",
    badge: "bg-warning text-[#16181d]",
    border: "border-warning",
    dot: "bg-warning",
  },
  ATTENDED: {
    label: "Con la carta",
    action: "Ya los atendí",
    badge: "bg-accent text-primary-ink",
    border: "border-primary/40",
    dot: "bg-primary/45",
  },
  ORDERED: {
    label: "Pidió",
    action: "Pidieron",
    badge: "bg-primary text-primary-foreground",
    border: "border-primary",
    dot: "bg-primary",
  },
  SERVED: {
    label: "Comiendo",
    action: "Les llegó todo",
    badge: "bg-success/15 text-success",
    border: "border-success/50",
    dot: "bg-success",
  },
  BILL_REQUESTED: {
    label: "Pidió la cuenta",
    action: "Piden la cuenta",
    badge: "bg-foreground text-background",
    border: "border-foreground",
    dot: "bg-foreground",
  },
};

export const TABLE_STATUS_ORDER: TableStatus[] = [
  "SEATED",
  "ATTENDED",
  "ORDERED",
  "SERVED",
  "BILL_REQUESTED",
];

/** "Hace 4 min" desde el último cambio de la mesa. */
export function sinceText(minutes: number) {
  if (minutes < 1) return "Recién";
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `Hace ${hours} h ${minutes % 60} min`;
}
