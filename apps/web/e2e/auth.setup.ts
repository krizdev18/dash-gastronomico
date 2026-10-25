import { expect, test as setup } from "@playwright/test";
import { ADMIN, COOKIES_SEEN, STORAGE_STATE } from "./fixtures";

// Inicia sesión una vez con el administrador del local demo (lo crea el seed) y guarda la cookie:
// los tests del panel arrancan ya logueados.

setup("iniciar sesión como administrador de Kaidō", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Email" }).fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill(ADMIN.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL("/panel/local-demo/pedidos");
  // El aviso de cookies ya visto: así no tapa botones en los tests del panel.
  await page.evaluate(({ name, value }) => localStorage.setItem(name, value), COOKIES_SEEN);
  await page.context().storageState({ path: STORAGE_STATE });
});
