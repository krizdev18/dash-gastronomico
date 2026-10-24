import { z } from "zod";
import { phoneSchema } from "../orders/order-input.schemas.js";

// Direcciones de la web que no pueden ser el link de una carta (/carta/<slug> no choca, pero el
// slug también se muestra solo y conviene que no se confunda con secciones del sitio).
const RESERVED = new Set(["admin", "api", "app", "carta", "login", "media", "panel", "registro"]);

/** El link de la carta: /carta/<slug>. Minúsculas, números y guiones. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Solo minúsculas, números y guiones")
  .min(3, "Al menos 3 caracteres")
  .max(40, "Hasta 40 caracteres")
  .refine((slug) => !RESERVED.has(slug), "Ese link está reservado");

const orderTypes = z
  .array(z.enum(["DELIVERY", "TAKEAWAY", "DINE_IN"]))
  .min(1, "Elegí al menos una forma de pedir")
  .transform((types) => [...new Set(types)]);

const whatsapp = z.union([z.literal(""), phoneSchema]).optional();
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Color inválido");
const text = (max: number) => z.string().trim().max(max);

export const createLocalSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre del local").max(60),
  slug: slugSchema.optional(),
  orderTypes,
  whatsappPhone: whatsapp,
});
export type CreateLocalInput = z.output<typeof createLocalSchema>;

export const updateLocalSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre del local").max(60).optional(),
  slug: slugSchema.optional(),
  orderTypes: orderTypes.optional(),
  whatsappPhone: whatsapp,
  branding: z
    .object({
      primaryColor: hex,
      secondaryColor: hex,
      backgroundColor: hex,
      tagline: text(80),
      instagram: text(40),
    })
    .partial()
    .optional(),
  agent: z
    .object({
      name: text(40),
      tone: text(120),
      address: text(160),
      deliveryInfo: text(400),
      closedMessage: text(300),
    })
    .partial()
    .optional(),
});
export type UpdateLocalInput = z.output<typeof updateLocalSchema>;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (HH:MM)");
const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));

/** Horarios de la semana: se reemplazan todos juntos. Un día puede tener varios turnos. */
export const hoursSchema = z
  .array(
    z
      .object({ dayOfWeek: z.number().int().min(0).max(6), opensAt: time, closesAt: time })
      .refine((range) => minutes(range.closesAt) > minutes(range.opensAt), {
        message: "La hora de cierre tiene que ser después de la de apertura",
        path: ["closesAt"],
      }),
  )
  .max(21)
  .refine(
    (ranges) =>
      ranges.every((a, i) =>
        ranges.every(
          (b, j) =>
            i === j ||
            a.dayOfWeek !== b.dayOfWeek ||
            minutes(a.closesAt) <= minutes(b.opensAt) ||
            minutes(b.closesAt) <= minutes(a.opensAt),
        ),
      ),
    "Hay turnos que se superponen el mismo día",
  );
export type HoursInput = z.output<typeof hoursSchema>;

// El panel achica el logo antes de subirlo (512 px): con este tope sobra.
export const MAX_LOGO_BYTES = 400 * 1024;
export const logoSchema = z.object({
  dataUrl: z
    .string()
    .regex(
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
      "Subí una imagen PNG, JPG o WebP",
    ),
});
