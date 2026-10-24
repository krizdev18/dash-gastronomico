# Dash Gastronómico

Sistema de gestión para locales gastronómicos con un agente de IA que toma pedidos por WhatsApp.

Monorepo con Turborepo y pnpm:

| Carpeta           | Qué es                                            | Puerto |
| ----------------- | ------------------------------------------------- | ------ |
| `apps/web`        | Panel web: Next.js + React + Tailwind + shadcn/ui | 3000   |
| `apps/api`        | API y webhooks: NestJS                            | 3001   |
| `apps/worker`     | Procesamiento en segundo plano: BullMQ            | —      |
| `packages/db`     | Prisma (esquema y cliente compartido)             | —      |
| `packages/config` | tsconfig, ESLint y Prettier compartidos           | —      |

## Requisitos

- Node.js 24 LTS (con [fnm](https://github.com/Schniz/fnm))
- pnpm (`corepack enable pnpm`)
- Docker Desktop

## Levantar el entorno desde cero

```bash
# 1. Variables de entorno: copiá el ejemplo y completá las claves que necesites
cp .env.example .env
#    DATABASE_URL=postgresql://dash:dash@localhost:5432/dash?schema=public
#    REDIS_URL=redis://localhost:6379

# 2. Postgres 16 y Redis 7
docker compose up -d

# 3. Dependencias
pnpm install

# 4. Web, API y worker en modo desarrollo
pnpm dev
```

Comprobar que todo responde:

- Web: http://localhost:3000
- API: http://localhost:3001/health → `{"status":"ok","db":"ok"}`
- Worker: en la consola aparece `Worker listo (Redis OK, ...)`
- Base de datos: `pnpm db:check`
- Panel del local demo, Kaidō Café (después de `pnpm db:seed`): http://localhost:3000/login con `kaido@holaplaton.com` / `kaido-demo-2026`. En una base publicada, el seed se corre con `SEED_ADMIN_PASSWORD` para usar una contraseña propia.

## Scripts

| Comando           | Qué hace                                                                 |
| ----------------- | ------------------------------------------------------------------------ |
| `pnpm dev`        | Levanta web, api y worker                                                |
| `pnpm build`      | Compila todo                                                             |
| `pnpm test`       | Tests unitarios (Vitest) de api y worker                                 |
| `pnpm lint`       | ESLint en todo el monorepo                                               |
| `pnpm test:e2e`   | E2E: API contra Postgres en Docker (Testcontainers) y web con Playwright |
| `pnpm db:migrate` | Crea y aplica migraciones (`prisma migrate dev`)                         |
| `pnpm db:push`    | Aplica el esquema sin crear migración (prototipos)                       |
| `pnpm db:seed`    | Carga el local demo Kaidō Café (idempotente; precios en parte estimados) |
| `pnpm db:studio`  | Abre Prisma Studio                                                       |
| `pnpm db:check`   | Verifica la conexión a Postgres                                          |

Los navegadores de Playwright se instalan dentro del proyecto con:

```bash
pnpm --filter @dash/web playwright:install
```

## Webhooks en local

Para recibir webhooks (WhatsApp, Mercado Pago) en tu máquina, exponé la API con un túnel:

```bash
cloudflared tunnel --url http://localhost:3001
```

## Claves y secretos

Las claves de API van **solo** en `.env`, que no se versiona. `.env.example` lista las variables necesarias, siempre vacías.

## Tests E2E de la web

`pnpm test:e2e` compila la web y la levanta con `next start`, porque `next dev` se satura con tres navegadores en paralelo. Si ya tenés `pnpm dev` corriendo, Playwright lo reutiliza: para la suite completa, cortalo antes. Para iterar rápido contra el servidor de desarrollo:

```bash
E2E_DEV=1 pnpm --filter @dash/web test:e2e --workers=1
```

Los tests recargan el seed antes de empezar, así que se pierden los cambios hechos a mano en el local demo.

Si el 3000 o el 3001 están ocupados por otro programa, los tests pueden usar otros puertos:

```bash
WEB_PORT=3100 API_PORT=3101 pnpm --filter @dash/web test:e2e
```
