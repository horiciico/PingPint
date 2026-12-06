# PingPint

A web platform for live quiz games in bars and at events, similar to Kahoot. The requirements are in [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) (in Romanian).

## Layout

| Path | What |
|---|---|
| `apps/web` | React + Vite frontend (TypeScript) |
| `apps/server` | Node.js backend: Fastify, Socket.IO, Prisma + PostgreSQL (TypeScript) |
| `packages/shared` | types and constants used by both |

Everything runs in Docker, in development and in production. Nothing needs to be installed on your computer except Docker.

## Development

```bash
cp .env.example .env              # first time only; edit the values if you like
docker compose up --build         # database, server and web app
```

- Web app: http://localhost:5173
- Server: http://localhost:3000 (`/health`, `/health/db`)
- The database is not published to your computer, so it never clashes with a local PostgreSQL.

Source changes in `apps/web/src`, `apps/server/src` and `packages/shared/src` reload automatically. Changes to `package.json`, config files or the Prisma schema need `docker compose up --build`. The server reads the built `packages/shared`, so rebuild after changing it.

```bash
docker compose run --rm server npm test    # all tests; Compose starts the database
docker compose down                        # stop; add -v to also delete the database
```

## Production images

```bash
docker compose -f docker-compose.prod.yml up --build
```

This runs the production images locally: the site on http://localhost:8080 (nginx) and the server on http://localhost:3000. It uses its own database volume.

## Project knowledge

Rules for working on this repository, decisions, open questions and the architecture are in `AGENTS.md` and `docs/agents/`.
