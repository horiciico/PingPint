# Decisions: stack and tooling

## D-012 · TypeScript on frontend and backend
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The frontend and the backend are written in TypeScript.
- **Why:** Shared types between client and server; Prisma generates types too.
- **Rejected:** JavaScript
- **Evidence:** user answer to Q-014, 2026-12-06
- **Source:** user · confidence high
- **Confirmed:** 2026-12-14

## D-013 · Fastify, Socket.IO, Vitest
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The backend uses Fastify. Live communication uses Socket.IO (WebSocket with built-in fallback). Unit and integration tests use Vitest; the load test is a Node script.
- **Why:** Light server, fallback included, test runner that fits Vite.
- **Rejected:** none discussed
- **Evidence:** user answer "yes" to the Q-014 recommendation, 2026-12-06
- **Source:** user · confidence high
- **Confirmed:** 2026-12-14

## D-014 · One repository, three packages
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The repository is a workspace with `apps/web`, `apps/server` and `packages/shared`.
- **Why:** Shared types and one place for everything.
- **Rejected:** separate repositories
- **Evidence:** user answer "yes" to the Q-014 recommendation, 2026-12-06
- **Source:** user · confidence high
- **Confirmed:** 2026-12-14

## D-016 · Cypress for browser tests and screenshots
- **Status:** superseded-by D-024
- **Date:** 2026-12-06
- **Rule:** Browser tests and screenshots use Cypress.
- **Why:** The user's choice.
- **Rejected:** Playwright
- **Evidence:** user answer to Q-015, 2026-12-06
- **Source:** user · confidence high

## D-019 · All code runs in Docker, in development and in production
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** All PingPint code runs inside Docker containers, in development and in production. The Dockerfiles have a development and a production target. Docker Compose runs the development environment. The production images are built from the same Dockerfiles.
- **Why:** The platform will be hosted soon, and the local setup must behave like production.
- **Rejected:** Node.js running directly on the developer's computer with only the database in Docker
- **Evidence:** user answers to the project-structure plan, 2026-12-06
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-020 · npm workspaces on Node 24
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The repository uses npm workspaces (apps/*, packages/*) and Node.js 24 LTS.
- **Why:** npm is already installed; Node 24 is the version on the user's computer.
- **Rejected:** pnpm
- **Evidence:** user answer to the project-structure plan, 2026-12-06; Node version assumed from the installed one (not stated by the user)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-021 · React Router for page navigation
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The web app uses React Router for its pages. The pages and addresses are listed in ARCHITECTURE.md.
- **Why:** The user asked for a navigable set of pages as the project skeleton.
- **Rejected:** none discussed
- **Evidence:** user answers in the chat, 2026-12-06 ("yes, put it on the same branch" after the proposed page list)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-15

## D-024 · Playwright for browser tests and screenshots
- **Status:** approved
- **Date:** 2026-12-08
- **Rule:** Browser tests use Playwright, in `apps/web/e2e/`, against the production images. Cypress is not used.
- **Why:** The user changed their mind in issue #8.
- **Rejected:** Cypress (D-016)
- **Evidence:** issue #8; the user's answer in the chat, 2026-12-08 ("change of mind, we will use playwright")
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-025 · The CI quality gate
- **Status:** approved
- **Date:** 2026-12-08
- **Rule:** Every push, and every pull request to master, runs in GitHub Actions: ESLint with no warnings, the TypeScript type check, Vitest with 100% coverage in web, server and shared, then Playwright, and the ledger lint (`docs/agents/tools/ledger-lint.py`). All of it runs in Docker. Coverage exclusions are only files with no logic, each explained in its config. No `v8 ignore`, `eslint-disable` or `@ts-ignore` without a written reason. TypeScript stays on 6.0 until typescript-eslint supports 7. No branch protection and no deployment yet.
- **Why:** The user wants a good CI before hosting.
- **Rejected:** running directly on the runner (against D-019); branch protection for now
- **Evidence:** issue #8 and the user's answers in the chat, 2026-12-08
- **Source:** user · confidence high

## D-026 · Production: one Azure VM, Docker Compose, Caddy, deploy on push to master
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Production runs on one Azure Ubuntu VM with Docker Compose (`docker-compose.prod.yml` plus `docker-compose.deploy.yml`). Caddy serves https://pingpint.duckdns.org, sends `/api/*` to the server and the rest to the web container. Every push to master that passes CI is deployed over SSH by `.github/workflows/deploy.yml`. Secrets live in the GitHub `production` environment and in the server's `.env`, never in Git.
- **Why:** The user chose Azure, the domain and deploy over SSH.
- **Rejected:** building images in CI and pushing them to a registry (more setup than needed now)
- **Evidence:** the user's answers in the chat, 2026-12-09; plan approved the same day; `deploy/README.md`
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10
