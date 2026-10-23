import { expect, test } from "@playwright/test";
import { ADMIN } from "./fixtures";

// Estos tests arrancan sin sesión.
test.use({ storageState: { cookies: [], origins: [] } });

test("sin sesión, el panel manda al login", async ({ page }) => {
  await page.goto("/panel/local-demo/carta");
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("heading", { name: "Entrá a tu local." })).toBeVisible();
});

test("una contraseña incorrecta muestra el error y conserva el email", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Email" }).fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill("no-es-la-clave");
  await page.getByRole("button", { name: "Ingresar" }).click();
  // Por texto: el anunciador de rutas de Next también tiene rol "alert".
  await expect(page.getByText("Email o contraseña incorrectos.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(ADMIN.email);
});

test("desde la portada entra al panel con la marca del local, y sale", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Ingresar a mi local" }).click();
  await expect(page).toHaveURL("/login");

  await page.getByRole("textbox", { name: "Email" }).fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill(ADMIN.password);
  await page.getByRole("button", { name: "Ingresar" }).click();

  // Con un solo local, va directo a sus pedidos: "a punto. × Kaidō".
  await expect(page).toHaveURL("/panel/local-demo/pedidos");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Inicio del panel" })).toBeVisible();
  await expect(header.getByRole("img", { name: "Kaidō Café" })).toBeVisible();
  await expect(header.getByText("Administración Kaidō")).toBeVisible();

  await header.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/panel/local-demo/carta");
  await expect(page).toHaveURL("/login");
});
