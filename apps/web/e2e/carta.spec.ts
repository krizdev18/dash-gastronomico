import { type Browser, expect, type Page, test } from "@playwright/test";
import { moveRightWithKeyboard } from "./board";
import { NO_SESSION } from "./fixtures";

const CARTA = "/carta/kaido";

/** El cliente no tiene sesión: entra a la carta desde el link, como cualquiera. */
async function customerPage(browser: Browser) {
  const context = await browser.newContext({ storageState: NO_SESSION });
  return context.newPage();
}

const ticketStrip = (page: Page) => page.getByRole("button", { name: /Ver el ticket y pedir/ });

test("el cliente arma su pedido, lo manda a la cocina y lo sigue mientras el local lo prepara", async ({
  page,
  browser,
  browserName,
}) => {
  // Nombre y teléfono propios: el cliente se reconoce por su WhatsApp, y los tres navegadores
  // corren a la vez.
  const name = `Cliente carta ${browserName} ${Date.now()}`;
  const customer = await customerPage(browser);
  await customer.goto(CARTA);
  await expect(customer.getByRole("heading", { level: 1, name: "Kaidō Café" })).toBeVisible();

  // Algo sin opciones, directo con el "+".
  await customer.getByRole("button", { name: "Agregar Medialuna de Manteca", exact: true }).click();
  await expect(ticketStrip(customer)).toContainText("1 cosa");

  // Un latte: hay que elegir tamaño y leche.
  await customer.getByRole("button", { name: /^Latte/ }).click();
  const sheet = customer.getByRole("dialog");
  await sheet.getByRole("radio", { name: "Grande" }).check();
  await sheet.getByRole("radio", { name: "De avena" }).check();
  await sheet.getByRole("button", { name: /^Agregar/ }).click();
  await expect(ticketStrip(customer)).toContainText("2 cosas");

  await ticketStrip(customer).click();
  const ticket = customer.getByRole("form", { name: "Tu comanda" });
  await expect(ticket).toContainText("1× Latte");
  await expect(ticket).toContainText("+ Grande · De avena");
  // El radio está oculto: se toca la opción entera, como lo hace una persona.
  await ticket.locator("label").filter({ hasText: "Retiro" }).click();
  await expect(ticket.getByRole("radio", { name: "Retiro" })).toBeChecked();
  await expect(ticket.getByLabel("Dirección")).toHaveCount(0);
  await ticket.getByLabel("Tu nombre").fill(name);
  await ticket
    .getByLabel("Tu WhatsApp")
    .fill(`11 ${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`);
  await ticket.getByRole("button", { name: "Mandar a la cocina" }).click();

  await expect(customer).toHaveURL(/\/carta\/kaido\/pedido\/[\w-]{20,}$/);
  await expect(customer.getByText("Recibimos tu pedido.")).toBeVisible();
  await expect(customer.getByRole("list", { name: "Estado del pedido" })).toContainText(
    "Listo para retirar",
  );

  // En el local: el pedido aparece en la comanda, marcado como de la carta online.
  await page.goto("/panel/local-demo/pedidos");
  const card = page.getByRole("listitem", { name: new RegExp(`de ${name}$`) });
  await expect(
    page.getByRole("region", { name: "Pendiente", exact: true }).getByText(name),
  ).toBeVisible();
  await expect(card).toContainText("Carta online");
  await expect(card).toContainText("Grande · De avena");

  // La cocina lo toma (con el teclado) y el cliente lo ve.
  await moveRightWithKeyboard(page, card, "En preparación");
  await expect(
    page.getByRole("region", { name: "En preparación", exact: true }).getByText(name),
  ).toBeVisible();

  await customer.reload();
  await expect(customer.getByText("Lo están preparando.")).toBeVisible();
  await customer.context().close();
});

test("el pedido queda guardado si se recarga la página, y se puede sacar", async ({ browser }) => {
  const customer = await customerPage(browser);
  await customer.goto(CARTA);
  await customer.getByRole("button", { name: "Agregar Medialuna de Manteca", exact: true }).click();
  await expect(ticketStrip(customer)).toContainText("1 cosa");

  await customer.reload();
  await expect(ticketStrip(customer)).toContainText("1 cosa");
  await expect(
    customer.getByRole("button", { name: /^Medialuna de Manteca/ }).getByText("×1"),
  ).toBeVisible();

  await ticketStrip(customer).click();
  await customer.getByRole("button", { name: "Sacar" }).click();
  await expect(customer.getByText("Tu comanda está vacía.")).toBeVisible();
  await customer.context().close();
});

test("sin elegir una opción obligatoria no se puede agregar", async ({ browser }) => {
  const customer = await customerPage(browser);
  await customer.goto(CARTA);
  await customer.getByRole("button", { name: /^Latte/ }).click();
  const sheet = customer.getByRole("dialog");
  await expect(sheet.getByRole("button", { name: /^Elegí/ })).toBeDisabled();

  await sheet.getByRole("radio", { name: "Chico" }).check();
  await sheet.getByRole("radio", { name: "Entera" }).check();
  await expect(sheet.getByRole("button", { name: /^Agregar/ })).toBeEnabled();
  await customer.context().close();
});

test("desde el link del bot, el pedido se termina por WhatsApp: se copia un mensaje con código", async ({
  browser,
}) => {
  const customer = await customerPage(browser);
  await customer.goto(`${CARTA}?wa=1`);
  await customer.getByRole("button", { name: "Agregar Medialuna de Manteca", exact: true }).click();
  await ticketStrip(customer).click();

  // Llegó desde WhatsApp: no pide datos, ofrece mandarlo por ahí.
  await expect(customer.getByLabel("Tu nombre")).toHaveCount(0);
  await customer.getByRole("button", { name: "Pedir por WhatsApp" }).click();

  const handoff = customer.getByRole("region", { name: "Pedido para WhatsApp" });
  const message = handoff.getByRole("textbox", { name: "Mensaje" });
  await expect(message).toHaveValue(
    /^¡Hola Kaidō Café! Quiero hacer este pedido \(código [A-Z2-9]{5}\):\n• 1× Medialuna de Manteca\nTotal: \$\s2\.500$/,
  );
  // Con el número del local, el botón abre WhatsApp con el mensaje ya escrito.
  const text = await message.inputValue();
  await expect(handoff.getByRole("link", { name: "Abrir WhatsApp" })).toHaveAttribute(
    "href",
    `https://wa.me/5491100000000?text=${encodeURIComponent(text)}`,
  );
  // El carrito queda vacío: el pedido sigue por WhatsApp.
  await customer.reload();
  await expect(ticketStrip(customer)).toHaveCount(0);
  await customer.context().close();
});
