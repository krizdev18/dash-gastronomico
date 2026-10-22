import { existsSync } from "node:fs";
import { createPrismaClient } from "../src/index.js";

if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const prisma = createPrismaClient();
try {
  const [row] = await prisma.$queryRaw<{ version: string }[]>`SELECT version()`;
  console.log(`Conexión OK: ${row?.version}`);
} finally {
  await prisma.$disconnect();
}
