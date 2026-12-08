# syntax=docker/dockerfile:1
# Build context: the repository root (see docker-compose.yml).

FROM node:24-slim AS base
WORKDIR /app

# Install only what the web app needs (the web app and the shared package).
FROM base AS deps
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci -w @pingpint/web -w @pingpint/shared

# Development image: Compose mounts the source on top for live reload.
FROM deps AS dev
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
# The web app imports the built shared package.
RUN npm run build -w @pingpint/shared
EXPOSE 5173
CMD ["npm", "run", "dev", "-w", "@pingpint/web"]

FROM dev AS build
RUN npm run build -w @pingpint/web

# Production image: the built site served by nginx.
FROM nginx:stable-alpine AS prod
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80

# Browser tests (docker-compose.e2e.yml). The image version must match @playwright/test.
FROM mcr.microsoft.com/playwright:v1.65.2-noble AS e2e
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci -w @pingpint/web
COPY apps/web/playwright.config.ts apps/web/
COPY apps/web/e2e apps/web/e2e
WORKDIR /app/apps/web
CMD ["npx", "playwright", "test"]
