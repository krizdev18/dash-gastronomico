import { expect, test } from "@playwright/test";

// Trabaja sobre el local demo del seed. Cada test usa nombres únicos para poder correr en paralelo.
// Next conserva ocultas las páginas ya visitadas (Activity), por eso los campos se buscan por rol
// (getByRole ignora lo oculto) y los textos se filtran por visibles.
const CARTA = "/panel/local-demo/carta";
const unique = (label: string, browserName: string) => `${label} ${browserName} ${Date.now()}`;

test("muestra la carta del local demo", async ({ page }) => {
  await page.goto(CARTA);
  await expect(page.getByRole("banner").getByRole("img", { name: "Kaidō Café" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "La vitrina" })).toBeVisible();
  const tarteleta = page.getByRole("listitem").filter({ hasText: "Tarteleta de Maracuyá" });
  await expect(tarteleta.getByText("Agotado", { exact: true })).toBeVisible();
});

test("crea, marca agotado, edita y borra un producto", async ({ page, browserName }) => {
  const name = unique("Café e2e", browserName);
  await page.goto(CARTA);
  await page.getByRole("link", { name: "Nuevo producto" }).click();

  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill(name);
  await page.getByRole("textbox", { name: "Precio", exact: true }).fill("10.500");
  await page.getByRole("combobox", { name: "Categoría" }).selectOption({ label: "De la barra" });
  await page.getByRole("checkbox", { name: /Leche.*Entera/ }).check();
  await page.getByRole("button", { name: "Crear producto" }).click();

  await expect(page).toHaveURL(CARTA);
  const row = page.getByRole("listitem").filter({ hasText: name });
  await expect(row).toContainText(/10\.500/);
  await expect(row).toContainText("Leche");

  await row.getByRole("button", { name: "Marcar agotado" }).click();
  await expect(row.getByText("Agotado", { exact: true })).toBeVisible();

  await row.getByRole("link", { name: "Editar" }).click();
  await expect(page.getByRole("textbox", { name: "Precio", exact: true })).toHaveValue("10500");
  await page.getByRole("textbox", { name: "Precio", exact: true }).fill("11.000");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page).toHaveURL(CARTA);
  await expect(row).toContainText(/11\.000/);

  // Next conserva la página de edición ya visitada: si el producto cambia desde la carta,
  // al volver a editarlo el formulario tiene que mostrar el dato nuevo y no el viejo.
  await row.getByRole("button", { name: "Marcar disponible" }).click();
  await expect(row.getByText("Agotado", { exact: true })).toHaveCount(0);
  await row.getByRole("link", { name: "Editar" }).click();
  await expect(page.getByRole("checkbox", { name: "Disponible para pedir" })).toBeChecked();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Borrar producto" }).click();
  await expect(page).toHaveURL(CARTA);
  await expect(page.getByText(name).filter({ visible: true })).toHaveCount(0);
});

test("no pierde lo escrito si el precio es inválido", async ({ page, browserName }) => {
  const name = unique("Precio malo", browserName);
  await page.goto(`${CARTA}/nuevo`);
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill(name);
  await page.getByRole("textbox", { name: "Precio", exact: true }).fill("diez mil");
  await page.getByRole("button", { name: "Crear producto" }).click();

  await expect(page.getByText("Ingresá un precio válido").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Nombre", exact: true })).toHaveValue(name);
});

test("crea una categoría y la renombra", async ({ page, browserName }) => {
  const name = unique("Categoría e2e", browserName);
  await page.goto(CARTA);
  await page.getByRole("textbox", { name: "Nombre de la nueva categoría" }).fill(name);
  await page.getByRole("button", { name: "Agregar categoría" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();

  const section = page.getByRole("region", { name: `Categoría ${name}`, exact: true });
  await section.getByRole("button", { name: "Renombrar" }).click();
  // Al renombrar, el título se reemplaza por el formulario.
  const renameForm = page.getByRole("form", { name: `Renombrar ${name}` });
  await renameForm.getByLabel("Nombre de la categoría").fill(`${name} bis`);
  await renameForm.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("heading", { name: `${name} bis` })).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("region", { name: `Categoría ${name} bis` })
    .getByRole("button", { name: "Borrar categoría" })
    .click();
  await expect(page.getByRole("heading", { name: `${name} bis` })).toHaveCount(0);
});

test("crea un grupo de opciones con opciones y lo borra", async ({ page, browserName }) => {
  const name = unique("Gustos e2e", browserName);
  await page.goto("/panel/local-demo/opciones");

  const newGroup = page.getByRole("form", { name: "Nuevo grupo de opciones" });
  await newGroup.getByLabel("Nombre del grupo").fill(name);
  await newGroup.getByLabel("Mínimo").fill("1");
  await newGroup.getByLabel("Máximo").fill("3");
  await newGroup.getByRole("button", { name: "Crear grupo" }).click();

  const group = page.getByRole("region", { name: `Grupo ${name}` });
  await expect(group.getByText("Elegí de 1 a 3")).toBeVisible();

  await group.getByLabel("Nombre de la opción").fill("Dulce de leche");
  await group.getByLabel("Cuánto suma al precio").fill("500");
  await group.getByRole("button", { name: "Agregar opción" }).click();
  await expect(group.getByText("Dulce de leche")).toBeVisible();
  await expect(group.getByText(/\+\s?\$\s?500/)).toBeVisible();

  await group.getByText("Editar grupo").click();
  page.once("dialog", (dialog) => dialog.accept());
  await group.getByRole("button", { name: "Borrar grupo" }).click();
  await expect(group).toHaveCount(0);
});
