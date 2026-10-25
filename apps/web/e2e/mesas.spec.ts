import { expect, type Page, test } from "@playwright/test";
import { moveRightWithKeyboard } from "./board";

// Cada navegador arma su propio sector con una mesa: los tres corren a la vez sobre el mismo local.

const article = (page: Page, table: string) =>
  page.getByRole("article", { name: `Mesa ${table}`, exact: true });

test("armar el salón, atender una mesa, cargarle un pedido y cerrar la cuenta", async ({
  page,
  browserName,
}) => {
  const stamp = `${Date.now()}`.slice(-6);
  const area = `Patio ${browserName} ${stamp}`;
  const table = `${browserName.slice(0, 2).toUpperCase()}${stamp}`;
  page.on("dialog", (dialog) => dialog.accept());

  // ── Armar: un sector nuevo con una mesa ──
  await page.goto("/panel/local-demo/mesas/configurar");
  const newArea = page.getByRole("form", { name: "Agregar un sector" });
  await newArea.getByLabel("Nombre").fill(area);
  await newArea.getByRole("button", { name: "Agregar sector" }).click();
  await expect(page.getByRole("heading", { name: area })).toBeVisible();

  const addTable = page.getByRole("form", { name: `Agregar una mesa en ${area}` });
  await addTable.getByLabel("Nombre").fill(table);
  await addTable.getByLabel("Lugares").fill("2");
  await addTable.getByRole("button", { name: "Agregar mesa" }).click();
  await expect(page.getByRole("button", { name: `Mesa ${table}, 2 lugares` })).toBeVisible();

  // ── El salón en vivo: llegan y los atienden ──
  await page.goto("/panel/local-demo/mesas");
  await expect(article(page, table)).toContainText("Libre");
  await article(page, table).getByRole("button", { name: "Llegaron" }).click();
  await expect(article(page, table)).toContainText("Sin atender");
  await article(page, table).getByRole("button", { name: "Ya los atendí" }).click();
  await expect(article(page, table)).toContainText("Con la carta");

  // ── Un pedido para la mesa: entra a la cocina y se suma a su cuenta ──
  await article(page, table)
    .getByRole("link", { name: `Cargar un pedido para la mesa ${table}` })
    .click();
  const form = page.getByRole("form", { name: "Nuevo pedido" });
  await expect(form.getByRole("combobox", { name: "Mesa" })).toHaveValue(/.+/);
  await page
    .getByRole("region", { name: "Carta" })
    .getByRole("button", { name: "Agregar Medialuna de Manteca" })
    .click();
  await form.getByRole("button", { name: "Cargar pedido" }).click();

  await expect(page.getByRole("heading", { name: `Mesa ${table} pidió.` })).toBeVisible();
  await expect(page.getByRole("region", { name: "La cuenta" })).toContainText(
    "Medialuna de Manteca",
  );
  // Con el pedido en la cocina, todavía no se puede cerrar. (El botón del detalle dice "Cerrar
  // mesa · $…": el salón también tiene botones "Cerrar mesa", en las mesas que pidieron la cuenta.)
  const close = page.getByRole("button", { name: /^Cerrar mesa · / });
  await expect(close).toBeDisabled();

  // ── La cocina lo saca: sale de "En preparación" a "Listo" ──
  await page.goto("/panel/local-demo/pedidos");
  const card = page.getByRole("listitem", { name: new RegExp(`de Mesa ${table}$`) });
  await moveRightWithKeyboard(page, card, "Listo");
  await expect(
    page.getByRole("region", { name: "Listo", exact: true }).getByRole("listitem", {
      name: new RegExp(`de Mesa ${table}$`),
    }),
  ).toBeVisible();

  // ── Se cierra la cuenta: lo listo se da por entregado y la mesa queda libre ──
  await page.goto("/panel/local-demo/mesas");
  await page.getByRole("link", { name: `Ver la mesa ${table}`, exact: true }).click();
  await expect(page.getByRole("heading", { name: `Mesa ${table} pidió.` })).toBeVisible();
  await expect(close).toBeEnabled();
  await close.click();
  await expect(page.getByRole("heading", { name: `Mesa ${table} libre.` })).toBeVisible();

  // ── Limpieza: se borra el sector con su mesa ──
  await page.goto("/panel/local-demo/mesas/configurar");
  await page
    .getByRole("form", { name: `Borrar el sector ${area}` })
    .getByRole("button", { name: "Borrar sector" })
    .click();
  await expect(page.getByRole("heading", { name: area })).toHaveCount(0);
});
