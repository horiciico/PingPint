# syntax=docker/dockerfile:1
# Build context: the repository root (see docker-compose.yml).

FROM node:24-slim AS base
WORKDIR /app

# Install only what the server needs (the server and the shared package).
FROM base AS deps
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci -w @pingpint/server -w @pingpint/shared

# Development image: Compose mounts the source folders on top for live reload.
FROM deps AS dev
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/server apps/server
RUN npm run build -w @pingpint/shared && npm run generate -w @pingpint/server
EXPOSE 3000
CMD ["npm", "run", "dev", "-w", "@pingpint/server"]

FROM dev AS build
RUN npm run build -w @pingpint/server

# Production image: compiled code and production dependencies only.
FROM base AS prod
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev -w @pingpint/server -w @pingpint/shared
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/server/dist apps/server/dist
USER node
EXPOSE 3000
CMD ["node", "apps/server/dist/src/index.js"]
