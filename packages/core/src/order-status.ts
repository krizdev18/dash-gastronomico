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

/** Columnas del tablero del panel, como una comanda: los pedidos se arrastran de una a otra. */
export const BOARD_COLUMNS = ["pending", "preparing", "ready", "on_the_way", "delivered"] as const;
export type BoardColumn = (typeof BOARD_COLUMNS)[number];

/** Columna donde se muestra un pedido; los rechazados y cancelados no van al tablero. */
export function boardColumn(status: OrderStatus): BoardColumn | null {
  switch (status) {
    case "RECEIVED":
      return "pending";
    case "ACCEPTED":
    case "PREPARING":
      return "preparing";
    case "READY":
      return "ready";
    case "ON_THE_WAY":
      return "on_the_way";
    case "DELIVERED":
      return "delivered";
    default:
      return null;
  }
}

// Estado en el que queda un pedido al soltarlo en cada columna. Soltarlo en "En preparación"
// lo acepta y lo pone en preparación de una vez: en la cocina, aceptar es empezar a cocinar.
const COLUMN_STATUS: Record<BoardColumn, OrderStatus> = {
  pending: "RECEIVED",
  preparing: "PREPARING",
  ready: "READY",
  on_the_way: "ON_THE_WAY",
  delivered: "DELIVERED",
};

const CLOSING: readonly OrderStatus[] = ["REJECTED", "CANCELLED"];

/**
 * Pasos para llevar un pedido a una columna del tablero, o `null` si no puede ir ahí.
 * Solo avanza (nunca vuelve atrás) y puede saltear columnas: un retiro soltado en "Entregado"
 * pasa por aceptado, en preparación y listo, y cada paso queda registrado. Rechazar y cancelar
 * no se hacen arrastrando.
 */
export function pathToColumn(
  order: { status: OrderStatus; type: OrderType },
  column: BoardColumn,
): OrderStatus[] | null {
  const target = COLUMN_STATUS[column];
  const path: OrderStatus[] = [];
  let status = order.status;
  while (status !== target) {
    // El flujo es lineal: fuera de rechazar o cancelar, hay a lo sumo un paso posible.
    const next = allowedTransitions({ status, type: order.type }).find(
      (to) => !CLOSING.includes(to),
    );
    if (!next) return null;
    path.push(next);
    status = next;
  }
  return path.length > 0 ? path : null;
}

/** Columnas a las que se puede arrastrar un pedido. */
export function reachableColumns(order: { status: OrderStatus; type: OrderType }): BoardColumn[] {
  return BOARD_COLUMNS.filter((column) => pathToColumn(order, column) !== null);
}
