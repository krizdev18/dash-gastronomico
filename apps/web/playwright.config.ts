import { defineConfig, devices } from "@playwright/test";

// Puertos configurables por si 3000 o 3001 están ocupados por otro programa:
// WEB_PORT=3100 API_PORT=3101 pnpm test:e2e
const webPort = process.env.WEB_PORT ?? "3000";
const apiPort = process.env.API_PORT ?? "3001";
const baseURL = `http://localhost:${webPort}`;
const apiURL = `http://localhost:${apiPort}`;

// Por defecto los tests corren contra la web compilada (next build + next start), igual que en producción.
// `next dev` compila a demanda y con tres navegadores en paralelo se satura: con E2E_DEV=1 se usa
// igual (más rápido para iterar), pero conviene correrlo con --workers=1.
const webCommand = process.env.E2E_DEV
  ? `pnpm exec next dev --port ${webPort}`
  : `pnpm build && pnpm exec next start --port ${webPort}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  // El panel necesita la API (y Postgres en Docker) además de la web.
  // Si ya hay algo escuchando en esos puertos, se reutiliza: para la suite completa, mejor cortarlo antes.
  webServer: [
    {
      command: "pnpm --filter @dash/api dev",
      // Una ruta que solo responde la API (con JSON), para no confundirla con otro programa en el puerto.
      url: `${apiURL}/locals/local-demo`,
      env: { API_PORT: apiPort },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: webCommand,
      url: baseURL,
      env: { API_URL: apiURL },
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
