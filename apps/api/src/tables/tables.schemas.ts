import { TABLE_STATUSES } from "@dash/core";
import { z } from "zod";

// Hasta dónde llega la cuadrícula de un sector: sobra para cualquier salón y evita valores absurdos.
export const MAX_COLUMNS = 12;
const MAX_ROWS = 40;

const name = (label: string) =>
  z.string().trim().min(1, `Poné el nombre ${label}`).max(30, "Hasta 30 caracteres");

export const createAreaSchema = z.object({
  name: name("del sector"),
  columns: z.number().int().min(1).max(MAX_COLUMNS).default(6),
});
export type CreateAreaInput = z.output<typeof createAreaSchema>;

export const updateAreaSchema = z.object({
  name: name("del sector").optional(),
  columns: z.number().int().min(1).max(MAX_COLUMNS).optional(),
  position: z.number().int().min(0).max(100).optional(),
});
export type UpdateAreaInput = z.output<typeof updateAreaSchema>;

const seats = z.number().int().min(1, "Al menos 1 lugar").max(40);

/** Sin nombre, la mesa toma el número que sigue. Va a la primera celda libre del sector. */
export const createTableSchema = z.object({
  areaId: z.string().min(1).max(64),
  name: name("de la mesa").optional(),
  seats: seats.default(4),
});
export type CreateTableInput = z.output<typeof createTableSchema>;

export const updateTableSchema = z.object({
  name: name("de la mesa").optional(),
  seats: seats.optional(),
});
export type UpdateTableInput = z.output<typeof updateTableSchema>;

/** Mover una mesa a una celda (de su sector o de otro). Si está ocupada, intercambian lugar. */
export const placeTableSchema = z.object({
  areaId: z.string().min(1).max(64),
  x: z
    .number()
    .int()
    .min(0)
    .max(MAX_COLUMNS - 1),
  y: z
    .number()
    .int()
    .min(0)
    .max(MAX_ROWS - 1),
});
export type PlaceTableInput = z.output<typeof placeTableSchema>;

export const openTableSchema = z.object({
  guests: z.number().int().min(1).max(99).optional(),
});

export const tableStatusSchema = z.object({ status: z.enum(TABLE_STATUSES) });
