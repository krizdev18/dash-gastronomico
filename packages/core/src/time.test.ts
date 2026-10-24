import { describeHours, openingStatus, startOfLocalDay } from "./time.js";

describe("startOfLocalDay", () => {
  it("devuelve la medianoche de Buenos Aires (UTC-3)", () => {
    // 23/10 10:30 en Buenos Aires = 13:30 UTC → el día empezó a las 03:00 UTC.
    const now = new Date("2026-10-23T13:30:00.000Z");
    expect(startOfLocalDay("America/Argentina/Buenos_Aires", now).toISOString()).toBe(
      "2026-10-23T03:00:00.000Z",
    );
  });

  it("de madrugada en UTC todavía es el día anterior en Buenos Aires", () => {
    // 24/10 01:00 UTC = 23/10 22:00 en Buenos Aires.
    const now = new Date("2026-10-24T01:00:00.000Z");
    expect(startOfLocalDay("America/Argentina/Buenos_Aires", now).toISOString()).toBe(
      "2026-10-23T03:00:00.000Z",
    );
  });

  it("funciona en otras zonas", () => {
    const now = new Date("2026-10-23T13:30:00.000Z");
    expect(startOfLocalDay("UTC", now).toISOString()).toBe("2026-10-23T00:00:00.000Z");
  });
});

describe("horarios del local", () => {
  const hours = [
    ...[1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, opensAt: "07:30", closesAt: "20:00" })),
    { dayOfWeek: 0, opensAt: "08:00", closesAt: "20:30" },
  ];
  const tz = "America/Argentina/Buenos_Aires";
  // Jueves 23/10/2026 en Buenos Aires (UTC-3).
  const at = (time: string) => new Date(`2026-10-23T${time}:00-03:00`);

  it("dice si está abierto, si cierra pronto y cuándo abre", () => {
    expect(openingStatus(hours, tz, at("12:00"))).toEqual({
      open: true,
      text: "Abierto · hasta las 20:00",
    });
    expect(openingStatus(hours, tz, at("19:45"))?.text).toBe("Cierra pronto · 20:00");
    expect(openingStatus(hours, tz, at("06:00"))?.text).toBe("Cerrado · abre a las 7:30");
    expect(openingStatus(hours, tz, at("21:00"))?.text).toBe("Cerrado · abre mañana a las 7:30");
  });

  it("resume la semana en una línea", () => {
    expect(describeHours(hours)).toBe("lunes a sábado 7:30–20:00 · domingo 8:00–20:30");
  });
});
