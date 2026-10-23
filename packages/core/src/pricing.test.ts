import { fromCents, orderTotal, priceLine, toCents } from "./pricing.js";

describe("precios", () => {
  it("convierte montos de la base (string) y del panel (number) a centavos", () => {
    expect(toCents("9500")).toBe(950000);
    expect(toCents("9500.50")).toBe(950050);
    expect(toCents(0.1)).toBe(10);
    expect(() => toCents("abc")).toThrow();
  });

  it("precio unitario = base + opciones, y el total de la línea multiplica la cantidad", () => {
    // Latte grande con leche de avena: 5.500 + 1.200 + 900.
    const line = priceLine({ basePrice: "5500", optionDeltas: ["1200", 900], quantity: 2 });
    expect(line).toEqual({ unitPrice: 760000, quantity: 2, lineTotal: 1520000 });
  });

  it("una opción puede abaratar el producto", () => {
    expect(priceLine({ basePrice: 8000, optionDeltas: [-1500], quantity: 1 }).unitPrice).toBe(
      650000,
    );
  });

  it("no acumula errores de redondeo (0,1 + 0,2)", () => {
    const lines = [
      priceLine({ basePrice: 0.1, quantity: 1 }),
      priceLine({ basePrice: 0.2, quantity: 1 }),
    ];
    expect(fromCents(orderTotal(lines))).toBe(0.3);
  });

  it("rechaza cantidades inválidas", () => {
    expect(() => priceLine({ basePrice: 100, quantity: 0 })).toThrow();
    expect(() => priceLine({ basePrice: 100, quantity: 1.5 })).toThrow();
  });
});
