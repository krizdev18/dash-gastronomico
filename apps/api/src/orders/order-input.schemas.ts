import { MAX_QUANTITY } from "@dash/core";
import { z } from "zod";

// Partes comunes de los pedidos que llegan de la carta online y del panel. Solo ids y cantidades:
// los precios los calcula el core.
const id = z.string().min(1).max(64);

export const orderItemsSchema = z
  .array(
    z.object({
      productId: id,
      quantity: z.number().int().min(1).max(MAX_QUANTITY),
      optionIds: z.array(id).max(30).default([]),
      notes: z.string().trim().max(200).optional(),
    }),
  )
  .min(1, "El pedido está vacío")
  .max(50);

/** Solo dígitos, con código de país (54 9 11…): es el mismo formato que usa WhatsApp. */
export const phoneSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ""))
  .pipe(z.string().min(8, "Revisá el teléfono").max(15, "Revisá el teléfono"));

export const addressSchema = z.string().trim().max(200).optional();
export const notesSchema = z.string().trim().max(300).optional();

/** Un envío necesita dirección: `.refine(hasDeliveryAddress, missingAddress)`. */
export const hasDeliveryAddress = (order: { type: string; address?: string }) =>
  order.type !== "DELIVERY" || (order.address?.length ?? 0) >= 4;
export const missingAddress = { path: ["address"], message: "Falta la dirección de entrega" };
