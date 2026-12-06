# Decisions: stack and tooling

## D-012 · TypeScript on frontend and backend
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The frontend and the backend are written in TypeScript.
- **Why:** Shared types between client and server; Prisma generates types too.
- **Rejected:** JavaScript
- **Evidence:** user answer to Q-014, 2026-12-06
- **Source:** user · confidence high

## D-013 · Fastify, Socket.IO, Vitest
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The backend uses Fastify. Live communication uses Socket.IO (WebSocket with built-in fallback). Unit and integration tests use Vitest; the load test is a Node script.
- **Why:** Light server, fallback included, test runner that fits Vite.
- **Rejected:** none discussed
- **Evidence:** user answer "yes" to the Q-014 recommendation, 2026-12-06
- **Source:** user · confidence high

## D-014 · One repository, three packages
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The repository is a workspace with `apps/web`, `apps/server` and `packages/shared`.
- **Why:** Shared types and one place for everything.
- **Rejected:** separate repositories
- **Evidence:** user answer "yes" to the Q-014 recommendation, 2026-12-06
- **Source:** user · confidence high

## D-016 · Cypress for browser tests and screenshots
- **Status:** approved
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

## D-020 · npm workspaces on Node 24
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The repository uses npm workspaces (apps/*, packages/*) and Node.js 24 LTS.
- **Why:** npm is already installed; Node 24 is the version on the user's computer.
- **Rejected:** pnpm
- **Evidence:** user answer to the project-structure plan, 2026-12-06; Node version assumed from the installed one (not stated by the user)
- **Source:** user · confidence high

## D-021 · React Router for page navigation
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The web app uses React Router for its pages. The pages and addresses are listed in ARCHITECTURE.md.
- **Why:** The user asked for a navigable set of pages as the project skeleton.
- **Rejected:** none discussed
- **Evidence:** user answers in the chat, 2026-12-06 ("yes, put it on the same branch" after the proposed page list)
- **Source:** user · confidence high
