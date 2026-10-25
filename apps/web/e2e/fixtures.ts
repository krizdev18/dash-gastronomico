// Datos compartidos por los tests e2e.

/** Administrador del local demo; lo crea el seed (packages/db/scripts/seed.ts). */
export const ADMIN = { email: "kaido@holaplaton.com", password: "kaido-demo-2026" };

/** Sesión guardada por auth.setup.ts y reutilizada por los tests del panel. */
export const STORAGE_STATE = "e2e/.auth/kaido.json";

/** Dirección de la web en los tests (la misma cuenta que playwright.config.ts). */
export const BASE_URL = `http://localhost:${process.env.WEB_PORT ?? "3000"}`;

/** Ya vio el aviso de cookies: así no tapa botones en los tests que no tratan de eso. */
export const COOKIES_SEEN = { name: "platon:cookies", value: "ok" };

/** Navegador sin sesión (pero con el aviso de cookies ya cerrado). */
export const NO_SESSION = {
  cookies: [],
  origins: [{ origin: BASE_URL, localStorage: [COOKIES_SEEN] }],
};
