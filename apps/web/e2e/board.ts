import { expect, type Locator, type Page } from "@playwright/test";

// Ayudas para mover pedidos en el tablero desde los tests.

// Los avisos del tablero para lectores de pantalla ("Moviendo…", "Sobre Listo."). Los tests los
// esperan para no ir más rápido que la página cuando la máquina está cargada.
export const announcer = (page: Page) => page.getByRole("status");

/**
 * Mueve un pedido una columna a la derecha con el teclado, como lo haría una persona: espacio
 * para levantarlo, flecha a la derecha y espacio para soltarlo.
 */
export async function moveRightWithKeyboard(page: Page, card: Locator, column: string) {
  await expect(card).toHaveAttribute("aria-roledescription", "pedido arrastrable");
  await card.focus();
  await page.keyboard.press("Space");
  await expect(announcer(page)).toContainText("Moviendo");
  // dnd-kit empieza a escuchar las flechas en un setTimeout después de levantar la tarjeta: un
  // timer de la página programado ahora corre después de ese, así la flecha no se pierde.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));
  await page.keyboard.press("ArrowRight");
  await expect(announcer(page)).toContainText(`Sobre ${column}.`);
  await page.keyboard.press("Space");
}
