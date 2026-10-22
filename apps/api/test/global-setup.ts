import { execSync } from "node:child_process";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

// Levanta un Postgres descartable para los tests e2e y le aplica las migraciones del proyecto.
// Así los tests nunca tocan la base de desarrollo.
export default async function setup(project: TestProject) {
  const container = await new PostgreSqlContainer("postgres:16-alpine").start();
  const databaseUrl = container.getConnectionUri();
  execSync("pnpm --filter @dash/db exec prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "ignore",
  });
  project.provide("databaseUrl", databaseUrl);

  return async () => {
    await container.stop();
  };
}
