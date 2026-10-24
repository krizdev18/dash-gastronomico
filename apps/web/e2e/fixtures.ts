// Datos compartidos por los tests e2e.

/** Administrador del local demo; lo crea el seed (packages/db/scripts/seed.ts). */
export const ADMIN = { email: "kaido@holaplaton.com", password: "kaido-demo-2026" };

/** Sesión guardada por auth.setup.ts y reutilizada por los tests del panel. */
export const STORAGE_STATE = "e2e/.auth/kaido.json";
