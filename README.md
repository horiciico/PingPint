# PingPint

A web platform for live quiz games in bars and at events, similar to Kahoot. The requirements are in [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) (in Romanian).

## Layout

| Path | What |
|---|---|
| `apps/web` | React + Vite frontend with React Router (TypeScript) |
| `apps/server` | Node.js backend: Fastify, Socket.IO, Prisma + PostgreSQL (TypeScript) |
| `packages/shared` | types and constants used by both |

The web app has placeholder pages you can click through; the list is in `docs/agents/ARCHITECTURE.md`. They are unstyled: real screens are designed and confirmed first (`docs/design/DESIGN.md`).

Everything runs in Docker, in development and in production. Nothing needs to be installed on your computer except Docker.

## Development

```bash
cp .env.example .env              # first time only; edit the values if you like
docker compose up --build         # database, server and web app
```

- Web app: http://localhost:5173
- Server: http://localhost:3000 (`/health`, `/health/db`; the API is also at http://localhost:5173/api)
- The database is not published to your computer, so it never clashes with a local PostgreSQL.

Source changes in `apps/web/src`, `apps/server/src` and `packages/shared/src` reload automatically, as do `apps/web/index.html` and `vite.config.ts`. Changes to dependencies (`package.json`), other config files or the Prisma schema need `docker compose up --build`.

```bash
docker compose run --rm server npm test -w @pingpint/server -w @pingpint/shared    # server and shared tests; Compose starts the database
docker compose run --rm web npm test -w @pingpint/web       # web tests (page routes)
docker compose down                        # stop; add -v to also delete the database
```

Your `.env` needs `JWT_SECRET` (see `.env.example`). Database migrations are applied automatically before the server starts; after adding one, run `docker compose up --build`.

## Checks (the same ones CI runs)

With Node 24 and Docker on your computer (no `npm install` needed):

```bash
npm test             # everything: lint, type check, tests with coverage, browser tests
npm run test:open    # the same checks, then the browser tests in Playwright's window (or: npm test -- --open)
```

A table shows the state of each step. Full output is in `output/test-logs/`. In Playwright's window, wait a minute before running the whole set again: the login limit (10 a minute) otherwise fails the later logins. The `rate-limit` test is hidden until you tick its project, and blocks logins for a minute too.

The commands behind it:

```bash
docker compose -f docker-compose.ci.yml run --build --rm quality   # lint, type check, tests with 100% coverage
docker compose -p pingpint-e2e -f docker-compose.prod.yml -f docker-compose.e2e.yml run --build --rm e2e   # browser tests
docker compose -p pingpint-e2e -f docker-compose.prod.yml -f docker-compose.e2e.yml down -v   # clean up
```

The browser test commands need the throwaway settings as environment variables: `npm test` sets them itself, and so does CI (`E2E_ENV` in `scripts/test-runner.mjs`, the `e2e` job in `.github/workflows/ci.yml`). To run them by hand, export those variables first.

Both use their own throwaway databases and do not touch your development data. GitHub Actions runs them on every push (`.github/workflows/ci.yml`).

## Production images

```bash
docker compose -f docker-compose.prod.yml up --build
```

This runs the production images locally: the site on http://localhost:8080 (nginx), which forwards `/api` to the server. The server has no port of its own here. It uses its own database volume.

## Deploying

Every push to `master` that passes CI is deployed to the server with Caddy providing HTTPS (D-026). One-time setup and the GitHub secrets are in [deploy/README.md](deploy/README.md).

## Project knowledge

Rules for working on this repository, decisions, open questions and the architecture are in `AGENTS.md` and `docs/agents/`.
