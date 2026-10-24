import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableShutdownHooks();
  // El logo del local llega como imagen en base64 dentro del JSON: más que los 100 kB por defecto.
  app.useBodyParser("json", { limit: "1mb" });
  // En Vercel el puerto llega en PORT; en local se usa API_PORT (por defecto 3001).
  const port = process.env.PORT ?? process.env.API_PORT ?? 3001;
  await app.listen(port);
  console.log(`API escuchando en http://localhost:${port}`);
}
// Sin `await` en el nivel superior: en Vercel el módulo tiene que terminar de cargar mientras
// `listen` queda en manos de la plataforma; con top-level await la función se colgaba hasta el timeout.
bootstrap().catch((error: unknown) => {
  console.error("No se pudo iniciar la API", error);
  process.exit(1);
});
