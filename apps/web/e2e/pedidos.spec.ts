import { expect, type Locator, type Page, test } from "@playwright/test";
import { createTestOrder } from "./db";

const PEDIDOS = "/panel/local-demo/pedidos";
const unique = (label: string, browserName: string) => `${label} ${browserName} ${Date.now()}`;

const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const card = (page: Page, customer: string) =>
  page.getByRole("listitem", { name: new RegExp(`de ${customer}$`) });

// Los avisos del tablero para lectores de pantalla ("Moviendo…", "Sobre Listo."). Los tests los
// esperan para no ir más rápido que la página cuando la máquina está cargada.
const announcer = (page: Page) => page.getByRole("status");

/**
 * Arrastra una tarjeta con el mouse hasta otra columna, como lo haría una persona: aprieta, se
 * mueve de a poco y suelta. Se mueve en horizontal: en pantalla ancha las columnas tienen todas
 * el mismo alto, así que a la altura de la tarjeta siempre está la columna de destino.
 * Si la columna acepta el pedido, se pasa su nombre para esperar a estar encima antes de soltar.
 */
async function drag(page: Page, from: Locator, to: Locator, accepts?: string) {
  // Que ya se pueda arrastrar: la página terminó de cargar y no está guardando un movimiento anterior.
  await expect(from).toHaveAttribute("aria-roledescription", "pedido arrastrable");
  // hover espera a que la tarjeta esté quieta y apunta a donde está en ese momento (otros tests
  // suman pedidos al tablero y pueden correrla). Arriba, sobre el número: lejos de links y botones.
  const grip = { x: 40, y: 24 };
  await from.hover({ position: grip });
  const start = (await from.boundingBox())!;
  const x = start.x + grip.x;
  const y = start.y + grip.y;
  await page.mouse.down();
  await page.mouse.move(x + 12, y, { steps: 3 });
  await expect(announcer(page)).toContainText("Moviendo");
  const target = (await to.boundingBox())!;
  await page.mouse.move(target.x + target.width / 2, y, { steps: 12 });
  if (accepts) await expect(announcer(page)).toContainText(`Sobre ${accepts}.`);
  await page.mouse.up();
}

test("el tablero muestra las 5 columnas con los pedidos del local", async ({ page }) => {
  await page.goto(PEDIDOS);
  for (const name of ["Pendiente", "En preparación", "Listo", "En camino", "Entregado"]) {
    await expect(column(page, name)).toBeVisible();
  }
  // Pedidos del seed: Sofía va en camino y el de Lucía tiene una nota para el repartidor.
  await expect(column(page, "En camino").getByText("Sofía")).toBeVisible();
  await expect(column(page, "En preparación").getByText("Tocar timbre 3B")).toBeVisible();
});

test("un delivery se arrastra columna por columna hasta entregarse", async ({
  page,
  browserName,
}) => {
  const customer = unique("Cliente e2e", browserName);
  await createTestOrder(customer, "DELIVERY");
  await page.goto(PEDIDOS);

  const order = card(page, customer);
  await expect(column(page, "Pendiente").getByText(customer)).toBeVisible();

  for (const name of ["En preparación", "Listo", "En camino", "Entregado"]) {
    await drag(page, order, column(page, name), name);
    await expect(column(page, name).getByText(customer)).toBeVisible();
  }
  // Entregado: ya no se mueve ni tiene acciones.
  await expect(order).not.toHaveAttribute("aria-roledescription");
  await expect(order.getByRole("button")).toHaveCount(0);
});

test("un retiro no puede ir En camino y se entrega directo desde Listo", async ({
  page,
  browserName,
}) => {
  const customer = unique("Retiro e2e", browserName);
  await createTestOrder(customer, "TAKEAWAY");
  await page.goto(PEDIDOS);

  const order = card(page, customer);
  // Se puede saltear columnas: de Pendiente directo a Listo.
  await drag(page, order, column(page, "Listo"), "Listo");
  await expect(column(page, "Listo").getByText(customer)).toBeVisible();

  // Soltarlo en "En camino" no hace nada: un retiro no sale con la moto.
  await drag(page, order, column(page, "En camino"));
  await expect(column(page, "Listo").getByText(customer)).toBeVisible();

  await drag(page, order, column(page, "Entregado"), "Entregado");
  await expect(column(page, "Entregado").getByText(customer)).toBeVisible();
});

test("con el teclado: espacio levanta el pedido, flechas eligen columna y espacio lo suelta", async ({
  page,
  browserName,
}) => {
  const customer = unique("Teclado e2e", browserName);
  await createTestOrder(customer);
  await page.goto(PEDIDOS);

  const order = card(page, customer);
  await expect(order).toHaveAttribute("aria-roledescription", "pedido arrastrable");
  await order.focus();
  await page.keyboard.press("Space");
  await expect(announcer(page)).toContainText("Moviendo");
  await page.keyboard.press("ArrowRight");
  await expect(announcer(page)).toContainText("Sobre En preparación.");
  await page.keyboard.press("Space");
  await expect(column(page, "En preparación").getByText(customer)).toBeVisible();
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
