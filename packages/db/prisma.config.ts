import { existsSync } from "node:fs";
import { defineConfig, env } from "prisma/config";

// En local las variables viven en el .env de la raíz del monorepo.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx scripts/seed.ts" },
  datasource: { url: env("DATABASE_URL") },
});
