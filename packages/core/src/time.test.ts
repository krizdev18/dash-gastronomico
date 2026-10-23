import { startOfLocalDay } from "./time.js";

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
