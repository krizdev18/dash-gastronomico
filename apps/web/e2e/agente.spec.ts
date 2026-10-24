import { expect, test } from "@playwright/test";

// Las respuestas del agente dependen del modelo de IA (Ollama), que no siempre está prendido donde
// corren los tests: acá se prueba la pantalla. El agente en sí tiene sus tests en la API.
test("la pantalla del agente está en el panel, lista para escribirle", async ({ page }) => {
  await page.goto("/panel/local-demo/pedidos");
  await page.getByRole("link", { name: "Agente" }).click();
  await expect(page).toHaveURL("/panel/local-demo/agente");
  await expect(page.getByRole("heading", { name: "Probá el agente de WhatsApp." })).toBeVisible();

  const chat = page.getByRole("region", { name: "Conversación" });
  await expect(chat.getByLabel("Mensaje")).toBeVisible();
  // Sin texto no se puede mandar.
  await expect(chat.getByRole("button", { name: "Enviar" })).toBeDisabled();
  await chat.getByLabel("Mensaje").fill("hola");
  await expect(chat.getByRole("button", { name: "Enviar" })).toBeEnabled();
});
