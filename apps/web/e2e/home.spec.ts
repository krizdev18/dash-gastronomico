import { expect, test } from "@playwright/test";

test("la portada carga y lleva al login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("A Punto");
  await expect(page.getByRole("heading", { name: "Tu local, a punto." })).toBeVisible();
  await page.getByRole("link", { name: "Ingresar a mi local" }).click();
  await expect(page).toHaveURL("/login");
});

test("una página que no existe muestra el 404 propio", async ({ page }) => {
  await page.goto("/panel/local-demo/carta/no-existe");
  await expect(page.getByRole("heading", { name: "Esto no está en la carta." })).toBeVisible();
  await page.getByRole("link", { name: "Volver al inicio" }).click();
  await expect(page).toHaveURL("/");
});
