import type { OpeningHours, PublicProduct } from "./types";

// Cuentas y textos de la carta online. Los precios que se muestran acá son una vista previa:
// al confirmar, la API los vuelve a calcular con la carta real.

/** "5500.50" → 550050 centavos. */
export const toCents = (amount: string | number) => Math.round(Number(amount) * 100);

/** Precio unitario de un producto con las opciones elegidas, en centavos. */
export function unitCents(product: PublicProduct, optionIds: string[]) {
  const chosen = new Set(optionIds);
  const deltas = product.optionGroups
    .flatMap((group) => group.options)
    .filter((option) => chosen.has(option.id))
    .reduce((sum, option) => sum + toCents(option.priceDelta), 0);
  return toCents(product.price) + deltas;
}

/** Grupos obligatorios que todavía no tienen lo mínimo elegido. */
export function missingGroups(product: PublicProduct, optionIds: string[]) {
  const chosen = new Set(optionIds);
  return product.optionGroups.filter(
    (group) => group.options.filter((option) => chosen.has(option.id)).length < group.minSelect,
  );
}

/**
 * Teléfono como lo usa WhatsApp: solo dígitos y con código de país. Acepta cómo lo escribe la
 * gente en Argentina: "11 5555-1234", "011 15 5555 1234", "+54 9 11 5555 1234".
 */
export function normalizePhone(input: string) {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("54")) return digits;
  digits = digits.replace(/^0/, "");
  // "11 15 5555 1234": el 15 de los celulares se saca (va el 9 después del 54).
  digits = digits.replace(/^(\d{2,4})15(\d{6,8})$/, (match, area: string, number: string) =>
    area.length + number.length === 10 ? area + number : match,
  );
  return digits.length === 10 ? `549${digits}` : digits;
}

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h! * 60 + m!;
};
const shortTime = (time: string) => time.replace(/^0/, "");

/** "Abierto · hasta las 20:00", "Cerrado · abre mañana a las 7:30"… en la hora del local. */
export function openingStatus(hours: OpeningHours[], timezone: string, now = new Date()) {
  if (hours.length === 0) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(part("weekday"));
  const minutes = Number(part("hour")) * 60 + Number(part("minute"));

  const today = hours.filter((h) => h.dayOfWeek === day);
  const current = today.find(
    (h) => minutesOf(h.opensAt) <= minutes && minutes < minutesOf(h.closesAt),
  );
  if (current) {
    const soon = minutesOf(current.closesAt) - minutes <= 30;
    return {
      open: true,
      text: soon
        ? `Cierra pronto · ${shortTime(current.closesAt)}`
        : `Abierto · hasta las ${shortTime(current.closesAt)}`,
    };
  }
  const laterToday = today
    .filter((h) => minutesOf(h.opensAt) > minutes)
    .sort((a, b) => minutesOf(a.opensAt) - minutesOf(b.opensAt))[0];
  if (laterToday)
    return { open: false, text: `Cerrado · abre a las ${shortTime(laterToday.opensAt)}` };
  for (let offset = 1; offset <= 7; offset++) {
    const next = hours
      .filter((h) => h.dayOfWeek === (day + offset) % 7)
      .sort((a, b) => minutesOf(a.opensAt) - minutesOf(b.opensAt))[0];
    if (next) {
      const when = offset === 1 ? "mañana" : `el ${WEEKDAYS[next.dayOfWeek]}`;
      return { open: false, text: `Cerrado · abre ${when} a las ${shortTime(next.opensAt)}` };
    }
  }
  return { open: false, text: "Cerrado" };
}
