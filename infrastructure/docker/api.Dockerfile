# syntax=docker/dockerfile:1.7
# PICKUPLY API — production image. Build from the repository root:
#   docker build -f infrastructure/docker/api.Dockerfile -t pickuply-api .
# Targets: `runtime` (default, the API) and `migrate` (one-off: migrations + reference data).

FROM node:24-alpine AS base
RUN npm install -g pnpm@10.34.9 && apk add --no-cache wget
WORKDIR /repo

# ── Build: full workspace for the API and its shared packages ──
FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --filter "@pickuply/api..." --filter "pickuply"
# Placeholder URL: generation does not connect to the database.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm --filter @pickuply/api db:generate \
 && pnpm --filter @pickuply/api build

# ── Migrate: run once per release before starting the new API version ──
FROM build AS migrate
WORKDIR /repo/backend/api
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && pnpm db:seed:reference"]

# ── Production dependencies only (no dev tools, no install scripts) ──
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY backend/api/package.json backend/api/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/validation/package.json packages/validation/
COPY packages/config/package.json packages/config/
RUN pnpm install --frozen-lockfile --prod --ignore-scripts --filter "@pickuply/api..."

# ── Runtime ──
FROM node:24-alpine AS runtime
RUN apk add --no-cache wget
ENV NODE_ENV=production PORT=3000 UPLOAD_DIR=/data/uploads
WORKDIR /app
COPY --from=deps --chown=node:node /repo/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/packages/shared-types/package.json ./packages/shared-types/package.json
COPY --from=build --chown=node:node /repo/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=build --chown=node:node /repo/packages/validation/package.json ./packages/validation/package.json
COPY --from=build --chown=node:node /repo/packages/validation/dist ./packages/validation/dist
COPY --from=build --chown=node:node /repo/backend/api/package.json ./backend/api/package.json
COPY --from=build --chown=node:node /repo/backend/api/dist ./backend/api/dist
# Workspace packages resolve through node_modules/@pickuply/* links to ../packages.
RUN rm -rf node_modules/@pickuply && mkdir -p node_modules/@pickuply \
 && ln -s ../../packages/shared-types node_modules/@pickuply/shared-types \
 && ln -s ../../packages/validation node_modules/@pickuply/validation \
 && mkdir -p /data/uploads && chown -R node:node /data
USER node
WORKDIR /app/backend/api
VOLUME ["/data/uploads"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "--enable-source-maps", "dist/main.js"]
