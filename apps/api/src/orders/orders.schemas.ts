import { BOARD_COLUMNS, ORDER_STATUSES } from "@dash/core";
import { z } from "zod";
import {
  addressSchema,
  hasDeliveryAddress,
  missingAddress,
  notesSchema,
  orderItemsSchema,
  phoneSchema,
} from "./order-input.schemas.js";

export const transitionSchema = z.object({
  to: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
});

export const moveSchema = z.object({ column: z.enum(BOARD_COLUMNS) });

/**
 * Pedido cargado desde el panel. A diferencia de la carta, nombre y teléfono son opcionales
 * (alguien en el mostrador puede no dejar datos) y se puede tomar para la mesa.
 */
export const staffOrderSchema = z
  .object({
    type: z.enum(["DELIVERY", "TAKEAWAY", "DINE_IN"]),
    customer: z
      .object({
        name: z.string().trim().max(80).optional(),
        phone: z.union([z.literal(""), phoneSchema]).optional(),
      })
      .optional(),
    address: addressSchema,
    notes: notesSchema,
    items: orderItemsSchema,
    sendToKitchen: z.boolean().default(true),
    /** Mesa a cuya cuenta se suma. Si estaba libre, queda ocupada. */
    tableId: z.string().min(1).max(64).optional(),
  })
  .refine(hasDeliveryAddress, missingAddress)
  .refine((order) => !order.tableId || order.type === "DINE_IN", {
    path: ["tableId"],
    message: "Solo los pedidos para comer en el local van a una mesa",
  });

export type StaffOrderInput = z.output<typeof staffOrderSchema>;
