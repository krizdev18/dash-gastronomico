import { expect, test } from "@playwright/test";

test("la portada carga y lleva al login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Platón");
  await expect(page.getByRole("heading", { name: "Tu local, al toque." })).toBeVisible();
  await page.getByRole("link", { name: "Ingresar a mi local" }).click();
  await expect(page).toHaveURL("/login");
});

test("la portada explica cada parte y tiene el pie con lo legal", async ({ page }) => {
  await page.goto("/");
  for (const heading of [
    "Del WhatsApp a la cocina, al toque.",
    "Todo tu local, en un solo panel.",
    "Cada mesa, a la vista.",
    "Sale, llega y toca el timbre.",
    "Lo que siempre nos preguntan.",
  ]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  // El reparto con flota todavía no está: se anuncia como próximamente.
  await expect(page.locator("#reparto")).toContainText("Próximamente");

  // Las preguntas se abren al tocarlas.
  await page.getByText("¿Tengo que instalar algo?").click();
  await expect(page.getByText(/funciona en el navegador/)).toBeVisible();

  const footer = page.getByRole("contentinfo");
  await footer.getByRole("link", { name: "Privacidad" }).click();
  await expect(page).toHaveURL("/privacidad");
  await expect(page.getByRole("heading", { name: "Privacidad y cookies." })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Cookies y almacenamiento del navegador" }),
  ).toContainText("platon_session");
});

test.describe("con el navegador limpio", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("el aviso de cookies aparece una vez y se cierra con Entendido", async ({ page }) => {
    await page.goto("/");
    const notice = page.getByRole("region", { name: "Aviso de cookies" });
    await expect(notice).toBeVisible();
    await expect(notice.getByRole("link", { name: "Más información" })).toHaveAttribute(
      "href",
      "/privacidad#cookies",
    );
    await notice.getByRole("button", { name: "Entendido" }).click();
    await expect(notice).toBeHidden();

    // Se recuerda: al volver, ya no aparece.
    await page.reload();
    await expect(page.getByRole("heading", { name: "Tu local, al toque." })).toBeVisible();
    await expect(page.getByRole("region", { name: "Aviso de cookies" })).toBeHidden();
  });
});

test("una página que no existe muestra el 404 propio", async ({ page }) => {
  await page.goto("/panel/local-demo/carta/no-existe");
  await expect(page.getByRole("heading", { name: "Esto no está en la carta." })).toBeVisible();
  await page.getByRole("link", { name: "Volver al inicio" }).click();
  await expect(page).toHaveURL("/");
});
