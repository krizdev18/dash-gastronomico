import { z } from "zod";
import {
  addressSchema,
  hasDeliveryAddress,
  missingAddress,
  notesSchema,
  orderItemsSchema,
  phoneSchema,
} from "../orders/order-input.schemas.js";

/** Lo que manda la carta online al confirmar. El cliente siempre deja nombre y WhatsApp. */
export const publicOrderSchema = z
  .object({
    type: z.enum(["DELIVERY", "TAKEAWAY"]),
    customer: z.object({
      name: z.string().trim().min(1, "Decinos tu nombre").max(80),
      phone: phoneSchema,
    }),
    address: addressSchema,
    notes: notesSchema,
    items: orderItemsSchema,
  })
  .refine(hasDeliveryAddress, missingAddress);

export type PublicOrderInput = z.output<typeof publicOrderSchema>;

/** Pedido armado en la carta para terminarlo por WhatsApp: solo lo elegido. */
export const cartDraftSchema = z.object({ items: orderItemsSchema });
export type CartDraftInput = z.output<typeof cartDraftSchema>;
