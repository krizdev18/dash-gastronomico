import { z } from "zod";

// Esquemas de entrada de la API de la carta. Los precios llegan como número y se guardan como Decimal(12, 2).
const MAX_AMOUNT = 9_999_999_999.99;
const name = z.string().trim().min(1).max(120);
const position = z.number().int().nonnegative();
const price = z.number().nonnegative().max(MAX_AMOUNT);
// Una opción puede abaratar el producto (ej. "Chica"), por eso admite negativos.
const priceDelta = z.number().min(-MAX_AMOUNT).max(MAX_AMOUNT);
const ids = z.array(z.string().min(1)).transform((list) => [...new Set(list)]);

export const createCategorySchema = z.object({ name, position: position.optional() });
export const updateCategorySchema = createCategorySchema.partial();

export const createProductSchema = z.object({
  name,
  description: z.string().trim().max(1000).nullish(),
  imageUrl: z.url().nullish(),
  price,
  categoryId: z.string().min(1).nullish(),
  available: z.boolean().optional(),
  /** null = no se controla stock. */
  stock: z.number().int().nonnegative().nullish(),
  position: position.optional(),
  /** Grupos de opciones del producto, en el orden en que se muestran. */
  optionGroupIds: ids.optional(),
});
export const updateProductSchema = createProductSchema.partial();

export const createOptionSchema = z.object({
  name,
  priceDelta: priceDelta.optional(),
  available: z.boolean().optional(),
  position: position.optional(),
});
export const updateOptionSchema = createOptionSchema.partial();

const selectLimits = {
  minSelect: z.number().int().nonnegative(),
  maxSelect: z.number().int().positive(),
};

export const createOptionGroupSchema = z
  .object({
    name,
    minSelect: selectLimits.minSelect.default(0),
    maxSelect: selectLimits.maxSelect.default(1),
    options: z.array(createOptionSchema).default([]),
  })
  .refine((group) => group.minSelect <= group.maxSelect, {
    message: "minSelect no puede ser mayor que maxSelect",
    path: ["minSelect"],
  });
// La relación entre minSelect y maxSelect se valida en el servicio, contra los valores guardados.
export const updateOptionGroupSchema = z.object({
  name: name.optional(),
  minSelect: selectLimits.minSelect.optional(),
  maxSelect: selectLimits.maxSelect.optional(),
});

export type CreateCategory = z.infer<typeof createCategorySchema>;
export type UpdateCategory = z.infer<typeof updateCategorySchema>;
export type CreateProduct = z.infer<typeof createProductSchema>;
export type UpdateProduct = z.infer<typeof updateProductSchema>;
export type CreateOption = z.infer<typeof createOptionSchema>;
export type UpdateOption = z.infer<typeof updateOptionSchema>;
export type CreateOptionGroup = z.infer<typeof createOptionGroupSchema>;
export type UpdateOptionGroup = z.infer<typeof updateOptionGroupSchema>;
