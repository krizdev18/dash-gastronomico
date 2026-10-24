import { matchByName, normalizeText } from "./match.js";

const menu = [
  { name: "Latte" },
  { name: "Latte Frío" },
  { name: "Flat White" },
  { name: "Medialuna de Manteca" },
  { name: "Medialuna con Dulce de Leche" },
  { name: "Café en grano Brasil ¼ kg" },
];

const found = (query: string) => {
  const match = matchByName(menu, query);
  return match.status === "found" ? match.item.name : match.status;
};

describe("buscar por nombre", () => {
  it("ignora acentos, mayúsculas y signos", () => {
    expect(normalizeText("  Café KAIDŌ ¼ kg! ")).toBe("cafe kaido kg");
    expect(found("latte frio")).toBe("Latte Frío");
    expect(found("FLAT WHITE")).toBe("Flat White");
  });

  it("perdona errores de tipeo y nombres a medias", () => {
    expect(found("flat whit")).toBe("Flat White");
    expect(found("medialuna de manteca")).toBe("Medialuna de Manteca");
    expect(found("medialuna dulce de leche")).toBe("Medialuna con Dulce de Leche");
  });

  it("el nombre exacto gana aunque haya otros parecidos", () => {
    expect(found("Latte")).toBe("Latte");
  });

  it("si no alcanza para decidir, es ambiguo; si no hay nada, no inventa", () => {
    const match = matchByName(menu, "medialuna");
    expect(match.status).toBe("ambiguous");
    if (match.status === "ambiguous") {
      expect(match.candidates.map((item) => item.name).sort()).toEqual([
        "Medialuna con Dulce de Leche",
        "Medialuna de Manteca",
      ]);
    }
    expect(found("pizza")).toBe("none");
  });
});
