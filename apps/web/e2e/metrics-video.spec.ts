import { expect, type Page, test } from "@playwright/test";

// El Chromium de Playwright no trae H.264 (Chrome y Safari reales sí): ahí la reproducción no se prueba.
const canPlayH264 = (page: Page) =>
  page.evaluate(
    () => document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"') !== "",
  );

const video = (page: Page) => page.locator('video[src="/videos/metricas-a-punto.mp4"]');
const isPlaying = (page: Page) =>
  video(page).evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0);

test("el video de métricas está en la portada con su descripción", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mirá cómo viene tu local." })).toBeVisible();
  await expect(video(page)).toHaveAttribute("poster", "/videos/metricas-a-punto-poster.jpg");
  await expect(video(page)).toHaveAccessibleDescription(/1\.284 pedidos/);
});

test("arranca al verse y el botón lo pausa", async ({ page }) => {
  await page.goto("/");
  test.skip(!(await canPlayH264(page)), "Este navegador de prueba no reproduce H.264");

  await video(page).scrollIntoViewIfNeeded();
  await expect.poll(() => isPlaying(page)).toBe(true);

  await page.getByRole("button", { name: "Pausar el video" }).click();
  await expect.poll(() => isPlaying(page)).toBe(false);
  await expect(page.getByRole("button", { name: "Reproducir el video" })).toBeVisible();

  // Pausado a mano, no vuelve a arrancar solo al salir y volver a la pantalla.
  await page.evaluate(() => window.scrollTo(0, 0));
  await video(page).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(await isPlaying(page)).toBe(false);
});

test("con 'reducir movimiento' no arranca solo", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  test.skip(!(await canPlayH264(page)), "Este navegador de prueba no reproduce H.264");

  await video(page).scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  expect(await isPlaying(page)).toBe(false);

  await page.getByRole("button", { name: "Reproducir el video" }).click();
  await expect.poll(() => isPlaying(page)).toBe(true);
});
