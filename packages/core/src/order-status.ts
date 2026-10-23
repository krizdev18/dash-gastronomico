// Estados de un pedido y qué cambios se permiten. Es la única fuente de verdad:
// la API, el agente de WhatsApp y la carta online llaman a estas funciones, nunca las reimplementan.

export const ORDER_STATUSES = [
  "RECEIVED",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "ON_THE_WAY",
  "DELIVERED",
  "REJECTED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type OrderType = "DELIVERY" | "TAKEAWAY" | "DINE_IN";

/**
 * Cambios permitidos desde cada estado.
 * - Un pedido recién entrado se acepta o se rechaza (rechazar = el local no lo toma).
 * - Ya aceptado, puede cancelarse en cualquier momento antes de entregarse.
 * - "Listo" va a "En camino" solo si es delivery; retiro y mesa pasan directo a "Entregado".
 */
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  RECEIVED: ["ACCEPTED", "REJECTED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["ON_THE_WAY", "DELIVERED", "CANCELLED"],
  ON_THE_WAY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  REJECTED: [],
  CANCELLED: [],
};

/** Estados a los que puede pasar un pedido, según su estado y su tipo. */
export function allowedTransitions(order: { status: OrderStatus; type: OrderType }): OrderStatus[] {
  return TRANSITIONS[order.status].filter((to) => {
    if (order.status !== "READY") return true;
    // Desde "Listo": delivery sale con la moto; retiro y mesa se entregan en el local.
    return order.type === "DELIVERY" ? to !== "DELIVERED" : to !== "ON_THE_WAY";
  });
}

export function canTransition(
  order: { status: OrderStatus; type: OrderType },
  to: OrderStatus,
): boolean {
  return allowedTransitions(order).includes(to);
}

/** Un pedido terminado ya no cambia. */
export const isFinal = (status: OrderStatus) => TRANSITIONS[status].length === 0;

/** Columnas del tablero del panel (como Porter: Pendiente, En preparación, En camino, Entregado). */
export type BoardColumn = "pending" | "preparing" | "on_the_way" | "delivered";

/** Columna donde se muestra un pedido; los rechazados y cancelados no van al tablero. */
export function boardColumn(status: OrderStatus): BoardColumn | null {
  switch (status) {
    case "RECEIVED":
      return "pending";
    case "ACCEPTED":
    case "PREPARING":
    case "READY":
      return "preparing";
    case "ON_THE_WAY":
      return "on_the_way";
    case "DELIVERED":
      return "delivered";
    default:
      return null;
  }
}
