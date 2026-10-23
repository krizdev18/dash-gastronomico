import { expect, type Page, test } from "@playwright/test";
import { createTestOrder } from "./db";

const PEDIDOS = "/panel/local-demo/pedidos";
const unique = (label: string, browserName: string) => `${label} ${browserName} ${Date.now()}`;

const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const card = (page: Page, customer: string) =>
  page.getByRole("listitem", { name: new RegExp(`de ${customer}$`) });

test("el tablero muestra las 4 columnas con los pedidos del local", async ({ page }) => {
  await page.goto(PEDIDOS);
  for (const name of ["Pendiente", "En preparación", "En camino", "Entregado"]) {
    await expect(column(page, name)).toBeVisible();
  }
  // Pedidos del seed: Sofía va en camino y el de Lucía tiene una nota para el repartidor.
  await expect(column(page, "En camino").getByText("Sofía")).toBeVisible();
  await expect(column(page, "En preparación").getByText("Tocar timbre 3B")).toBeVisible();
});

test("un delivery recorre todo el tablero hasta entregarse", async ({ page, browserName }) => {
  const customer = unique("Cliente e2e", browserName);
  await createTestOrder(customer, "DELIVERY");
  await page.goto(PEDIDOS);

  const order = card(page, customer);
  await expect(
    column(page, "Pendiente").getByRole("listitem", { name: new RegExp(customer) }),
  ).toBeVisible();

  await order.getByRole("button", { name: "Aceptar" }).click();
  await expect(column(page, "En preparación").getByText(customer)).toBeVisible();
  await expect(order.getByText("Aceptado")).toBeVisible();

  await order.getByRole("button", { name: "Empezar a preparar" }).click();
  await expect(order.getByText("Preparando")).toBeVisible();

  await order.getByRole("button", { name: "Marcar listo" }).click();
  await expect(order.getByText("Listo", { exact: true })).toBeVisible();

  await order.getByRole("button", { name: "Despachar" }).click();
  await expect(column(page, "En camino").getByText(customer)).toBeVisible();

  await order.getByRole("button", { name: "Entregado" }).click();
  await expect(column(page, "Entregado").getByText(customer)).toBeVisible();
  // Entregado: ya no tiene acciones.
  await expect(order.getByRole("button")).toHaveCount(0);
});

test("un retiro listo se entrega directo, sin pasar por En camino", async ({
  page,
  browserName,
}) => {
  const customer = unique("Retiro e2e", browserName);
  await createTestOrder(customer, "TAKEAWAY");
  await page.goto(PEDIDOS);

  const order = card(page, customer);
  for (const action of ["Aceptar", "Empezar a preparar", "Marcar listo"]) {
    await order.getByRole("button", { name: action }).click();
    await expect(order.getByRole("button", { name: action })).toHaveCount(0);
  }
  await expect(order.getByRole("button", { name: "Despachar" })).toHaveCount(0);
  await order.getByRole("button", { name: "Entregado" }).click();
  await expect(column(page, "Entregado").getByText(customer)).toBeVisible();
});

test("rechazar pide confirmación y saca el pedido del tablero", async ({ page, browserName }) => {
  const customer = unique("Rechazo e2e", browserName);
  await createTestOrder(customer);
  await page.goto(PEDIDOS);

  const order = card(page, customer);
  page.once("dialog", (dialog) => dialog.accept());
  await order.getByRole("button", { name: "Rechazar" }).click();
  await expect(order).toHaveCount(0);
});
