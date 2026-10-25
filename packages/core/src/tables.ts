// Mesas del salón: el recorrido de una mesa ocupada, cómo la mueven los pedidos, la cuenta y el
// lugar de cada mesa en la cuadrícula de su sector. La API y el panel usan estas reglas.

import type { OrderStatus } from "./order-status.js";
import { type Money, toCents } from "./pricing.js";

/** Estados de una mesa ocupada. Libre no es un estado: es no tener una ocupación abierta. */
export const TABLE_STATUSES = [
  "SEATED",
  "ATTENDED",
  "ORDERED",
  "SERVED",
  "BILL_REQUESTED",
] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

/**
 * El paso siguiente del recorrido de siempre (llegaron → con la carta → pidieron → comiendo →
 * pidieron la cuenta), o `null` cuando lo que sigue es cerrar la mesa. El personal igual puede
 * poner cualquier estado: la mesa refleja lo que pasa, y a veces se marca tarde o de más.
 */
export function nextTableStatus(status: TableStatus): TableStatus | null {
  const index = TABLE_STATUSES.indexOf(status);
  return TABLE_STATUSES[index + 1] ?? null;
}

/** Al cargar un pedido para la mesa, queda en "Pidió". Si ya comían, es otra vuelta. */
export const statusAfterOrder = (): TableStatus => "ORDERED";

/**
 * Cuando la cocina entrega (o se cancela) un pedido de la mesa: si esperaban la comida y ya no
 * queda nada en curso, pasan a "Comiendo". Devuelve el estado nuevo, o `null` si no cambia.
 */
export function statusAfterKitchen(
  status: TableStatus,
  ordersInProgress: number,
): TableStatus | null {
  return status === "ORDERED" && ordersInProgress === 0 ? "SERVED" : null;
}

const IN_KITCHEN: readonly OrderStatus[] = ["RECEIVED", "ACCEPTED", "PREPARING"];
const NOT_CHARGED: readonly OrderStatus[] = ["REJECTED", "CANCELLED"];

/** Un pedido que todavía está en la cocina impide cerrar la mesa. */
export const blocksClosing = (status: OrderStatus) => IN_KITCHEN.includes(status);

/** Pedido que sigue en curso para la mesa: en la cocina o listo para llevar. */
export const inProgressForTable = (status: OrderStatus) =>
  IN_KITCHEN.includes(status) || status === "READY";

/** Lo listo que nadie marcó como entregado se da por entregado al cerrar la mesa. */
export const deliveredOnClose = (status: OrderStatus) => status === "READY";

/** La cuenta de la mesa, en centavos: todos sus pedidos menos los rechazados y cancelados. */
export function tableBill(orders: { status: OrderStatus; total: Money }[]): number {
  return orders
    .filter((order) => !NOT_CHARGED.includes(order.status))
    .reduce((sum, order) => sum + toCents(order.total), 0);
}

/** A partir de cuántos minutos una mesa sin atender (o que pidió la cuenta) se marca como urgente. */
export const TABLE_WAIT_ALERT_MINUTES = 5;

/** Lo urgente es lo que espera al personal: que alguien se acerque, o cobrar. */
export function tableNeedsAttention(status: TableStatus, minutesInStatus: number): boolean {
  return (
    (status === "SEATED" || status === "BILL_REQUESTED") &&
    minutesInStatus >= TABLE_WAIT_ALERT_MINUTES
  );
}

// ── Lugar en la cuadrícula ──

export type Cell = { x: number; y: number };

/** La primera celda libre del sector, recorriendo fila por fila. */
export function firstFreeCell(occupied: Cell[], columns: number): Cell {
  const taken = new Set(occupied.map((cell) => `${cell.x},${cell.y}`));
  for (let y = 0; ; y++) {
    for (let x = 0; x < columns; x++) if (!taken.has(`${x},${y}`)) return { x, y };
  }
}

/** Filas que ocupa un sector: hasta la última mesa (al menos una). */
export function areaRows(tables: Cell[]): number {
  return Math.max(0, ...tables.map((table) => table.y)) + 1;
}

/**
 * Al angostar un sector, las mesas que quedan afuera pasan a la primera celda libre. Devuelve
 * solo las que se mueven, con su lugar nuevo.
 */
export function fitToColumns<T extends Cell & { id: string }>(
  tables: T[],
  columns: number,
): { id: string; x: number; y: number }[] {
  const staying = tables.filter((table) => table.x < columns);
  const moved: { id: string; x: number; y: number }[] = [];
  for (const table of tables) {
    if (table.x < columns) continue;
    const cell = firstFreeCell([...staying, ...moved], columns);
    moved.push({ id: table.id, ...cell });
  }
  return moved;
}

/** Nombre para la mesa nueva: el número que sigue al más alto (las que tienen otro nombre no cuentan). */
export function nextTableName(names: string[]): string {
  const numbers = names.filter((name) => /^\d+$/.test(name)).map(Number);
  return String(Math.max(0, ...numbers) + 1);
}
