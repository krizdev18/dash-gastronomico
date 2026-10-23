import type { OptionGroup } from "./types";

const currency = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** 9500 → "$ 9.500" */
export function formatMoney(value: string | number): string {
  return currency.format(Number(value));
}

/** Valor para precargar un input de precio: 9500.5 → "9500,5". */
export function moneyInputValue(value: string | number): string {
  return String(Number(value)).replace(".", ",");
}

/**
 * Interpreta un monto escrito a la argentina: "9.500", "9500,50" o "$ 9.500".
 * Devuelve NaN si no es un número.
 */
export function parseMoney(input: string): number {
  const clean = input.replace(/[$\s]/g, "");
  if (!/^-?[\d.,]+$/.test(clean)) return NaN;
  const normalized = clean.includes(",")
    ? clean.replace(/\./g, "").replace(",", ".")
    : clean.replace(/\.(?=\d{3}(\.|$))/g, ""); // sin coma, los puntos seguidos de 3 dígitos son de miles
  return Number(normalized);
}

/** "Elegí 1", "Elegí de 1 a 3", "Hasta 3"… */
export function selectionRule({
  minSelect,
  maxSelect,
}: Pick<OptionGroup, "minSelect" | "maxSelect">) {
  if (minSelect === maxSelect) return `Elegí ${minSelect}`;
  if (minSelect === 0) return maxSelect === 1 ? "Opcional" : `Hasta ${maxSelect}`;
  return `Elegí de ${minSelect} a ${maxSelect}`;
}
