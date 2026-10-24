# Imagen de la API (NestJS). Se construye desde la raíz del monorepo:
#   docker build -f apps/api/Dockerfile -t platon-api .
ARG NODE_IMAGE=node:24.22.1-bookworm-slim

FROM ${NODE_IMAGE} AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

# 1. Copia mínima del monorepo con solo lo que necesita la API.
FROM base AS pruner
COPY . .
RUN pnpm dlx turbo@2.11.10 prune @dash/api --docker

# 2. Dependencias (capa cacheable) y build.
FROM base AS builder
COPY --from=pruner /repo/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY --from=pruner /repo/out/full/ .
RUN pnpm turbo run build --filter=@dash/api
# Solo la API con sus dependencias de producción (incluye @dash/db ya compilado).
RUN pnpm --filter @dash/api deploy --prod --legacy /out

# 3. Imagen final: sin herramientas de build y sin root.
FROM ${NODE_IMAGE} AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder --chown=node:node /out .
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
