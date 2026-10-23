// Fechas en la zona horaria del local: el servidor puede estar en otro país, y "hoy" para el tablero
// es el día del local (la medianoche de Buenos Aires, no la de Virginia).

/** Instante en que empezó el día del local (00:00 en su zona horaria) que contiene a `now`. */
export function startOfLocalDay(timeZone: string, now: Date = new Date()): Date {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  // Cuánto va del día en la zona del local, en milisegundos; se lo resta a `now`.
  const elapsed =
    ((Number(parts.hour) * 60 + Number(parts.minute)) * 60 + Number(parts.second)) * 1000 +
    now.getMilliseconds();
  return new Date(now.getTime() - elapsed);
}
