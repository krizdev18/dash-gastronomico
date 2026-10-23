// Precios y totales. Se calcula en centavos enteros para no arrastrar errores de redondeo:
// el total que confirma el agente tiene que ser exactamente el que se guarda.

export type Money = string | number;

/** "9500.50" o 9500.5 → 950050 centavos. */
export function toCents(value: Money): number {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) throw new Error(`Monto inválido: ${value}`);
  return Math.round(amount * 100);
}

/** 950050 centavos → 9500.5 (el formato con el que se guarda en la base). */
export const fromCents = (cents: number) => cents / 100;

export type PricedLine = { unitPrice: number; quantity: number; lineTotal: number };

/** Precio unitario = base + lo que suman las opciones elegidas. Todo en centavos. */
export function priceLine(line: {
  basePrice: Money;
  optionDeltas?: Money[];
  quantity: number;
}): PricedLine {
  if (!Number.isInteger(line.quantity) || line.quantity < 1) {
    throw new Error(`Cantidad inválida: ${line.quantity}`);
  }
  const unitPrice =
    toCents(line.basePrice) +
    (line.optionDeltas ?? []).reduce<number>((sum, d) => sum + toCents(d), 0);
  return { unitPrice, quantity: line.quantity, lineTotal: unitPrice * line.quantity };
}

export function orderTotal(lines: Pick<PricedLine, "lineTotal">[]): number {
  return lines.reduce((sum, line) => sum + line.lineTotal, 0);
}
