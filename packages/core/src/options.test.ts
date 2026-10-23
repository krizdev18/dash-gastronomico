import { describeSelectionError, type OptionGroupRule, validateSelection } from "./options.js";

const gustos: OptionGroupRule = {
  id: "gustos",
  name: "Gustos",
  minSelect: 1,
  maxSelect: 2,
  options: [
    { id: "ddl", name: "Dulce de leche", available: true },
    { id: "frutilla", name: "Frutilla", available: true },
    { id: "vainilla", name: "Vainilla", available: true },
    { id: "pistacho", name: "Pistacho", available: false },
  ],
};
const extras: OptionGroupRule = {
  id: "extras",
  name: "Extras",
  minSelect: 0,
  maxSelect: 3,
  options: [{ id: "salsa", name: "Salsa de chocolate", available: true }],
};

describe("validación de opciones", () => {
  it("acepta una elección dentro de los límites", () => {
    expect(validateSelection([gustos, extras], ["ddl", "frutilla"])).toEqual([]);
  });

  it("3 gustos en un 1/4 que admite 2: dice el máximo y las opciones válidas", () => {
    const errors = validateSelection([gustos], ["ddl", "frutilla", "vainilla"]);
    expect(errors).toEqual([
      {
        code: "too_many",
        group: "Gustos",
        max: 2,
        chosen: 3,
        valid: ["Dulce de leche", "Frutilla", "Vainilla"],
      },
    ]);
    expect(describeSelectionError(errors[0]!)).toBe(
      "En Gustos podés elegir hasta 2 y elegiste 3. Opciones: Dulce de leche, Frutilla, Vainilla.",
    );
  });

  it("un grupo obligatorio sin elegir es un error", () => {
    expect(validateSelection([gustos], [])).toMatchObject([
      { code: "too_few", group: "Gustos", min: 1 },
    ]);
  });

  it("rechaza opciones agotadas y opciones de otro producto", () => {
    expect(validateSelection([gustos], ["pistacho"])).toEqual([
      { code: "unavailable_option", group: "Gustos", option: "Pistacho" },
    ]);
    expect(validateSelection([gustos], ["ddl", "inventada"])).toEqual([
      { code: "unknown_option", optionId: "inventada" },
    ]);
  });
});
