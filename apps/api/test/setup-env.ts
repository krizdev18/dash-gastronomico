import { inject } from "vitest";

// Apunta la app al Postgres de los tests. ConfigModule no pisa variables que ya existen.
process.env.DATABASE_URL = inject("databaseUrl");
