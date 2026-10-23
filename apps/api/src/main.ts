import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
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
