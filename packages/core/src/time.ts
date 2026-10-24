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

export type OpeningHours = { dayOfWeek: number; opensAt: string; closesAt: string };

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h! * 60 + m!;
};
const shortTime = (time: string) => time.replace(/^0/, "");

/** Día de la semana (0 = domingo) y hora en la zona del local. */
export function localClock(timeZone: string, now: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(part("weekday"));
  return {
    day,
    dayName: WEEKDAYS[day]!,
    time: `${part("hour")}:${part("minute")}`,
    minutes: Number(part("hour")) * 60 + Number(part("minute")),
  };
}

/**
 * "Abierto · hasta las 20:00", "Cerrado · abre mañana a las 7:30"… en la hora del local.
 * Lo usan la carta online y el agente (que así no inventa horarios).
 */
export function openingStatus(hours: OpeningHours[], timeZone: string, now: Date = new Date()) {
  if (hours.length === 0) return null;
  const { day, minutes } = localClock(timeZone, now);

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
  if (laterToday) {
    return { open: false, text: `Cerrado · abre a las ${shortTime(laterToday.opensAt)}` };
  }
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

/** "lunes a sábado 7:30–20:00 · domingo 8:00–20:30": los horarios en una línea. */
export function describeHours(hours: OpeningHours[]) {
  const byDay = new Map<number, string>();
  for (const h of [...hours].sort((a, b) => minutesOf(a.opensAt) - minutesOf(b.opensAt))) {
    const range = `${shortTime(h.opensAt)}–${shortTime(h.closesAt)}`;
    byDay.set(h.dayOfWeek, byDay.has(h.dayOfWeek) ? `${byDay.get(h.dayOfWeek)} y ${range}` : range);
  }
  // Días seguidos con el mismo horario se agrupan ("lunes a sábado"). La semana arranca el lunes.
  const order = [1, 2, 3, 4, 5, 6, 0].filter((day) => byDay.has(day));
  const groups: { from: number; to: number; range: string }[] = [];
  for (const day of order) {
    const last = groups.at(-1);
    const consecutive = last && (last.to + 1) % 7 === day;
    if (last && consecutive && last.range === byDay.get(day)) last.to = day;
    else groups.push({ from: day, to: day, range: byDay.get(day)! });
  }
  return groups
    .map(({ from, to, range }) =>
      from === to ? `${WEEKDAYS[from]} ${range}` : `${WEEKDAYS[from]} a ${WEEKDAYS[to]} ${range}`,
    )
    .join(" · ");
}
