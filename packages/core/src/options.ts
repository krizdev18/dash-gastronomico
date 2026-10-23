// Validación de las opciones elegidas para un producto (tamaño, gustos, extras).
// La regla vive en los datos (minSelect/maxSelect), no en el prompt del agente: si alguien pide
// 3 gustos en un 1/4 que admite 2, el servidor lo rechaza y dice cuáles son las opciones válidas.

export type OptionGroupRule = {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: { id: string; name: string; available: boolean }[];
};

export type SelectionError =
  | { code: "unknown_option"; optionId: string }
  | { code: "unavailable_option"; group: string; option: string }
  | { code: "too_few"; group: string; min: number; chosen: number; valid: string[] }
  | { code: "too_many"; group: string; max: number; chosen: number; valid: string[] };

/** Devuelve la lista de errores; vacía si la elección es válida. */
export function validateSelection(
  groups: OptionGroupRule[],
  selectedOptionIds: string[],
): SelectionError[] {
  const errors: SelectionError[] = [];
  const selected = new Set(selectedOptionIds);

  const known = new Set(groups.flatMap((group) => group.options.map((option) => option.id)));
  for (const id of selected)
    if (!known.has(id)) errors.push({ code: "unknown_option", optionId: id });

  for (const group of groups) {
    const chosen = group.options.filter((option) => selected.has(option.id));
    for (const option of chosen) {
      if (!option.available)
        errors.push({ code: "unavailable_option", group: group.name, option: option.name });
    }
    const valid = group.options.filter((option) => option.available).map((option) => option.name);
    if (chosen.length < group.minSelect) {
      errors.push({
        code: "too_few",
        group: group.name,
        min: group.minSelect,
        chosen: chosen.length,
        valid,
      });
    }
    if (chosen.length > group.maxSelect) {
      errors.push({
        code: "too_many",
        group: group.name,
        max: group.maxSelect,
        chosen: chosen.length,
        valid,
      });
    }
  }
  return errors;
}

/** Mensaje legible para el panel o para que el agente se lo explique al cliente. */
export function describeSelectionError(error: SelectionError): string {
  switch (error.code) {
    case "unknown_option":
      return "Elegiste una opción que no existe para este producto.";
    case "unavailable_option":
      return `${error.option} (${error.group}) no está disponible.`;
    case "too_few":
      return `En ${error.group} tenés que elegir al menos ${error.min}. Opciones: ${error.valid.join(", ")}.`;
    case "too_many":
      return `En ${error.group} podés elegir hasta ${error.max} y elegiste ${error.chosen}. Opciones: ${error.valid.join(", ")}.`;
  }
}
