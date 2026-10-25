import { expect, test } from "@playwright/test";
import { NO_SESSION } from "./fixtures";

// Un PNG de 1×1: alcanza para probar la subida del logo.
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

// El dueño de un local nuevo llega sin sesión.
test.use({ storageState: NO_SESSION });

test("un dueño se registra, crea su local, lo configura y su carta lo muestra", async ({
  page,
  browserName,
}) => {
  const stamp = `${browserName}-${Date.now()}`;
  const localName = `Bodegón ${stamp}`;

  // 1) Registro, desde el login.
  await page.goto("/login");
  await page.getByRole("link", { name: "Registrá tu local" }).click();
  await expect(page).toHaveURL("/registro");
  // Next deja montado (oculto) el login de la página anterior: solo los campos visibles.
  await page.getByLabel("Tu nombre").fill("Marta Prueba");
  await page.getByLabel("Email").filter({ visible: true }).fill(`marta-${stamp}@test.dev`);
  await page.getByLabel("Contraseña").filter({ visible: true }).fill("clave-de-prueba");
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();

  // 2) Crear el local: el link sale del nombre.
  await expect(page).toHaveURL("/panel/nuevo");
  await expect(page.getByRole("heading", { name: /Marta, contanos de tu local/ })).toBeVisible();
  await page.getByLabel("Nombre del local").fill(localName);
  const slug = `bodegon-${stamp}`;
  await expect(page.getByLabel("Link de tu carta")).toHaveValue(slug);
  await expect(page.getByLabel("Disponible")).toBeVisible();
  await page.getByRole("button", { name: "Crear mi local" }).click();

  // 3) Ajustes, con la bienvenida y lo que falta.
  await expect(page).toHaveURL(/\/panel\/[\w-]+\/ajustes\?bienvenida=1$/);
  const steps = page.getByRole("region", { name: `¡Listo, ${localName} ya existe!` });
  await expect(steps).toContainText("Te faltan 4 pasos");

  // Marca: una paleta lista y el logo.
  const brand = page.getByRole("region", { name: "Marca" });
  await brand.getByRole("button", { name: "Marino" }).click();
  await brand.getByLabel("Frase").fill("comida de siempre");
  await brand.locator('input[type="file"]').setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: PNG_1PX,
  });
  await expect(brand.getByRole("img", { name: "Logo actual" })).toBeVisible();
  await brand.getByRole("button", { name: "Guardar" }).click();
  await expect(brand.getByRole("status")).toHaveText("Guardado");

  // Horarios: el lunes, y copiado a toda la semana.
  const hours = page.getByRole("region", { name: "Horarios" });
  const monday = hours.getByRole("listitem", { name: "Lunes" });
  await monday.getByRole("checkbox").check();
  await monday.getByLabel("Lunes: abre").fill("12:00");
  await monday.getByRole("button", { name: "Copiar a todos" }).click();
  await expect(hours.getByLabel("Domingo: abre")).toHaveValue("12:00");
  await hours.getByRole("button", { name: "Guardar" }).click();
  await expect(hours.getByRole("status")).toHaveText("Guardado");

  // Agente: el tono y la dirección.
  const agent = page.getByRole("region", { name: "Agente de WhatsApp" });
  await agent.getByRole("button", { name: "formal, con usted" }).click();
  await agent.getByLabel("Dirección").fill("Av. Siempreviva 742");
  await agent.getByRole("button", { name: "Guardar" }).click();
  await expect(agent.getByRole("status")).toHaveText("Guardado");

  // 4) Su carta online ya tiene nombre, frase, logo y horario.
  await page.goto(`/carta/${slug}`);
  await expect(page.getByRole("heading", { level: 1, name: localName })).toBeVisible();
  await expect(page.getByText("comida de siempre")).toBeVisible();
  await expect(page.getByRole("img", { name: localName })).toBeVisible();
  await expect(page.getByText("Estamos armando la carta")).toBeVisible();
});

test("no deja registrar dos veces el mismo email", async ({ page, browserName }) => {
  const email = `doble-${browserName}-${Date.now()}@test.dev`;
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.context().clearCookies();
    await page.goto("/registro");
    await page.getByLabel("Tu nombre").fill("Doble");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Contraseña").fill("clave-de-prueba");
    await page.getByRole("button", { name: "Crear mi cuenta" }).click();
    if (attempt === 0) await expect(page).toHaveURL("/panel/nuevo");
  }
  await expect(page.getByText("Ya hay una cuenta con ese email")).toBeVisible();
});
