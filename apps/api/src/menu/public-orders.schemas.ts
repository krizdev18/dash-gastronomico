import { MAX_QUANTITY } from "@dash/core";
import { z } from "zod";

// Lo que manda la carta online al confirmar. Solo ids y cantidades: los precios los calcula el core.
const id = z.string().min(1).max(64);

export const publicOrderSchema = z
  .object({
    type: z.enum(["DELIVERY", "TAKEAWAY"]),
    customer: z.object({
      name: z.string().trim().min(1, "Decinos tu nombre").max(80),
      // Solo dígitos, con código de país (54 9 11…): es el mismo formato que usa WhatsApp.
      phone: z
        .string()
        .transform((value) => value.replace(/\D/g, ""))
        .pipe(z.string().min(8, "Revisá el teléfono").max(15, "Revisá el teléfono")),
    }),
    address: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(300).optional(),
    items: z
      .array(
        z.object({
          productId: id,
          quantity: z.number().int().min(1).max(MAX_QUANTITY),
          optionIds: z.array(id).max(30).default([]),
          notes: z.string().trim().max(200).optional(),
        }),
      )
      .min(1, "El pedido está vacío")
      .max(50),
  })
  .refine((order) => order.type !== "DELIVERY" || (order.address?.length ?? 0) >= 4, {
    path: ["address"],
    message: "Falta la dirección de entrega",
  });

export type PublicOrderInput = z.output<typeof publicOrderSchema>;
