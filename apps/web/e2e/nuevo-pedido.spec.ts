import { expect, type Page, test } from "@playwright/test";
import { createTestOrder } from "./orders";

const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const card = (page: Page, customer: string) =>
  page.getByRole("listitem", { name: new RegExp(`de ${customer}$`) });

test("un pedido por teléfono: encuentra al cliente, arma la comanda y entra a la cocina", async ({
  page,
  browserName,
}) => {
  // Un cliente que ya pidió por la carta: su teléfono y su dirección quedaron guardados.
  const name = `Cliente fiel ${browserName} ${Date.now()}`;
  const phone = `54911${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  await createTestOrder(name, "DELIVERY", phone);

  await page.goto("/panel/local-demo/pedidos");
  await page.getByRole("link", { name: "Nuevo pedido" }).click();
  await expect(page).toHaveURL("/panel/local-demo/pedidos/nuevo");

  const form = page.getByRole("form", { name: "Nuevo pedido" });
  await form.getByLabel("Teléfono").fill(phone.slice(-8));
  await form.getByRole("button", { name: new RegExp(name) }).click();
  await expect(form.getByLabel("Nombre")).toHaveValue(name);
  await expect(form.getByLabel("Dirección")).toHaveValue("Av. Siempreviva 742");

  const carta = page.getByRole("region", { name: "Carta" });
  await carta.getByRole("button", { name: "Agregar Medialuna de Manteca" }).click();
  await carta.getByRole("button", { name: "Agregar Medialuna de Manteca" }).click();
  await carta.getByRole("button", { name: "Agregar Latte" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("radio", { name: "Chico" }).check();
  await sheet.getByRole("radio", { name: "Entera" }).check();
  await sheet.getByRole("button", { name: /^Agregar/ }).click();

  await expect(form.getByRole("listitem", { name: "2 Medialuna de Manteca" })).toBeVisible();
  await expect(form.getByRole("listitem", { name: "1 Latte" })).toContainText("Chico · Entera");
  await form.getByRole("button", { name: "Cargar pedido" }).click();

  // Directo a la cocina, marcado como cargado desde el panel.
  await expect(page).toHaveURL("/panel/local-demo/pedidos");
  // El cliente ya tenía su pedido de la carta en Pendiente; el nuevo es el de En preparación.
  const loaded = column(page, "En preparación").getByRole("listitem", {
    name: new RegExp(`de ${name}$`),
  });
  await expect(loaded).toContainText("Panel");
  await expect(loaded).toContainText("2× Medialuna de Manteca");
});

test("en el mostrador alcanza con un nombre, y puede quedar en Pendiente", async ({
  page,
  browserName,
}) => {
  const name = `Mostrador ${browserName} ${Date.now()}`;
  await page.goto("/panel/local-demo/pedidos/nuevo");

  const form = page.getByRole("form", { name: "Nuevo pedido" });
  // El radio está oculto: se toca la opción entera.
  await form.locator("label").filter({ hasText: "Retiro" }).click();
  await form.getByLabel("Nombre").fill(name);
  await form.getByLabel("Mandar directo a la cocina").uncheck();
  await page
    .getByRole("region", { name: "Carta" })
    .getByRole("button", { name: "Agregar Medialuna de Manteca" })
    .click();
  await form.getByRole("button", { name: "Cargar pedido" }).click();

  await expect(page).toHaveURL("/panel/local-demo/pedidos");
  await expect(column(page, "Pendiente").getByText(name)).toBeVisible();
  // Sin teléfono: la tarjeta no ofrece llamar.
  await expect(card(page, name).getByRole("link")).toHaveCount(0);
});
