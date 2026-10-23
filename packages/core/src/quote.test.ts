import { type CatalogProduct, quoteOrder } from "./quote.js";

const leche = {
  id: "g-leche",
  name: "Leche",
  minSelect: 1,
  maxSelect: 1,
  options: [
    { id: "o-entera", name: "Entera", available: true, priceDelta: "0" },
    { id: "o-avena", name: "De avena", available: true, priceDelta: "900" },
    { id: "o-almendra", name: "De almendras", available: false, priceDelta: "1100" },
  ],
};

const catalog: CatalogProduct[] = [
  {
    id: "latte",
    name: "Latte",
    price: "5500",
    available: true,
    stock: null,
    optionGroups: [leche],
  },
  {
    id: "roll",
    name: "Roll de Canela",
    price: "5500",
    available: true,
    stock: 2,
    optionGroups: [],
  },
  {
    id: "matilda",
    name: "Matilda",
    price: "15000",
    available: false,
    stock: null,
    optionGroups: [],
  },
];

describe("cotizar un pedido", () => {
  it("calcula cada línea con sus opciones y el total, en centavos", () => {
    const quote = quoteOrder(catalog, [
      { productId: "latte", quantity: 2, optionIds: ["o-avena"], notes: "  bien caliente " },
      { productId: "roll", quantity: 1, optionIds: [] },
    ]);
    expect(quote).toEqual({
      ok: true,
      total: 2 * 640000 + 550000,
      lines: [
        {
          productId: "latte",
          productName: "Latte",
          quantity: 2,
          unitPrice: 640000,
          lineTotal: 1280000,
          options: [{ group: "Leche", option: "De avena", priceDelta: 900 }],
          notes: "bien caliente",
        },
        {
          productId: "roll",
          productName: "Roll de Canela",
          quantity: 1,
          unitPrice: 550000,
          lineTotal: 550000,
          options: [],
          notes: null,
        },
      ],
    });
  });

  it("rechaza productos agotados, inexistentes y opciones inválidas, con un mensaje para el cliente", () => {
    const quote = quoteOrder(catalog, [
      { productId: "matilda", quantity: 1, optionIds: [] },
      { productId: "no-existe", quantity: 1, optionIds: [] },
      { productId: "latte", quantity: 1, optionIds: [] },
      { productId: "latte", quantity: 1, optionIds: ["o-almendra"] },
    ]);
    expect(quote.ok).toBe(false);
    if (quote.ok) return;
    expect(quote.errors.map((error) => error.item)).toEqual([0, 1, 2, 3]);
    expect(quote.errors[0]!.message).toBe("Matilda está agotado.");
    expect(quote.errors[2]!.message).toContain("En Leche tenés que elegir al menos 1");
    expect(quote.errors[3]!.message).toContain("De almendras (Leche) no está disponible.");
  });

  it("controla el stock con la cantidad total pedida de cada producto", () => {
    const quote = quoteOrder(catalog, [
      { productId: "roll", quantity: 1, optionIds: [] },
      { productId: "roll", quantity: 2, optionIds: [] },
    ]);
    expect(quote).toEqual({
      ok: false,
      errors: [{ item: -1, message: "De Roll de Canela quedan 2." }],
    });
  });

  it("no acepta pedidos vacíos ni cantidades raras", () => {
    expect(quoteOrder(catalog, []).ok).toBe(false);
    for (const quantity of [0, -1, 1.5, 100]) {
      expect(quoteOrder(catalog, [{ productId: "roll", quantity, optionIds: [] }]).ok).toBe(false);
    }
  });
});
