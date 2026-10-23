// Cotización de un pedido: de "qué pidió el cliente" (ids y cantidades) a las líneas con precio que
// se guardan. La usan la carta online y el panel, y la va a usar el agente: el precio nunca lo
// manda el cliente, siempre se recalcula acá con los datos de la carta.

import { describeSelectionError, type OptionGroupRule, validateSelection } from "./options.js";
import { type Money, priceLine, toCents } from "./pricing.js";

export type CatalogProduct = {
  id: string;
  name: string;
  price: Money;
  available: boolean;
  /** null = no se controla stock. */
  stock: number | null;
  /** En el orden en que se muestran. */
  optionGroups: CatalogOptionGroup[];
};

export type CatalogOptionGroup = Omit<OptionGroupRule, "options"> & {
  options: (OptionGroupRule["options"][number] & { priceDelta: Money })[];
};

export type RequestedItem = {
  productId: string;
  quantity: number;
  optionIds: string[];
  notes?: string | null;
};

export type QuotedLine = {
  productId: string;
  productName: string;
  quantity: number;
  /** Centavos: precio base + opciones. */
  unitPrice: number;
  lineTotal: number;
  /** Como se guarda en OrderItem.options: lo elegido, con nombres, por si después cambia la carta. */
  options: { group: string; option: string; priceDelta: number }[];
  notes: string | null;
};

export type Quote =
  | { ok: true; lines: QuotedLine[]; total: number }
  | { ok: false; errors: { item: number; message: string }[] };

export const MAX_QUANTITY = 99;

/** Valida cada línea contra la carta y calcula precios y total (en centavos). */
export function quoteOrder(catalog: CatalogProduct[], items: RequestedItem[]): Quote {
  const products = new Map(catalog.map((product) => [product.id, product]));
  const errors: { item: number; message: string }[] = [];
  const lines: QuotedLine[] = [];
  // Para controlar el stock con la cantidad total pedida de cada producto.
  const requested = new Map<string, number>();

  if (items.length === 0) errors.push({ item: -1, message: "El pedido está vacío." });

  items.forEach((item, index) => {
    const fail = (message: string) => errors.push({ item: index, message });
    const product = products.get(item.productId);
    if (!product) return fail("Ese producto ya no está en la carta.");
    if (!product.available) return fail(`${product.name} está agotado.`);
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY) {
      return fail(`La cantidad de ${product.name} tiene que ser de 1 a ${MAX_QUANTITY}.`);
    }

    const selectionErrors = validateSelection(product.optionGroups, item.optionIds);
    if (selectionErrors.length > 0) {
      return fail(`${product.name}: ${selectionErrors.map(describeSelectionError).join(" ")}`);
    }

    const chosen = new Set(item.optionIds);
    const options = product.optionGroups.flatMap((group) =>
      group.options
        .filter((option) => chosen.has(option.id))
        .map((option) => ({
          group: group.name,
          option: option.name,
          priceDelta: toCents(option.priceDelta) / 100,
        })),
    );
    const priced = priceLine({
      basePrice: product.price,
      optionDeltas: options.map((option) => option.priceDelta),
      quantity: item.quantity,
    });
    requested.set(product.id, (requested.get(product.id) ?? 0) + item.quantity);
    lines.push({
      productId: product.id,
      productName: product.name,
      quantity: item.quantity,
      unitPrice: priced.unitPrice,
      lineTotal: priced.lineTotal,
      options,
      notes: item.notes?.trim() || null,
    });
  });

  for (const [productId, quantity] of requested) {
    const product = products.get(productId)!;
    if (product.stock !== null && quantity > product.stock) {
      errors.push({
        item: -1,
        message:
          product.stock === 0
            ? `${product.name} está agotado.`
            : `De ${product.name} quedan ${product.stock}.`,
      });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, lines, total: lines.reduce((sum, line) => sum + line.lineTotal, 0) };
}
