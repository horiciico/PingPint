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
