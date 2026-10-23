import { existsSync } from "node:fs";
import { defineConfig, env } from "prisma/config";

// En local las variables viven en el .env de la raíz del monorepo.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx scripts/seed.ts" },
  // `prisma generate` no necesita la base: en el build de Vercel no hay DATABASE_URL.
  // Migraciones y seed sí la necesitan, y ahí sigue siendo obligatoria.
  ...(process.env.DATABASE_URL && { datasource: { url: env("DATABASE_URL") } }),
});
