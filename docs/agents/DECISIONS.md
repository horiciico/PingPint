# Decisions — PingPint

<!-- graffino-agentic:begin v1 -->
> Constraints the code must obey. Status: `approved` (obey) · `proposed` (do not
> build on it) · `superseded-by <ID>` (kept to explain old code).
> Adding or changing an entry needs the user's OK (AGENTS.md → The gate).
<!-- graffino-agentic:end -->

## Index
### [Architecture](decisions/architecture.md)
- D-001 · Stack: React + Vite, Node.js, PostgreSQL + Prisma
- D-003 · Cloud server that tolerates poor connections
- D-007 · WebSocket with a fallback
- D-008 · Server-controlled game states
- D-011 · State recovers from the server
- D-015 · Game state in memory, saved to PostgreSQL
- D-027 · Email verification before the first login
- D-031 · The first admin comes from the environment
- D-032 · Accounts: email or username and password, 48-hour JWT in an HttpOnly cookie
- D-033 · Password reset by email, except for the admin from the environment

### [Design](decisions/design.md)
- D-022 · Visual style: dark-first, minimal, amber accent, left drawer navigation

### [Product](decisions/product.md)
- D-004 · Romanian and English
- D-005 · Three roles: player, host, admin
- D-017 · Anyone can host; players join with a code
- D-018 · A game holds at most 100 players
- D-029 · All frontend text goes through i18n, in Romanian and English
- D-034 · A quiz holds questions directly, is changed only by its creator and can be saved unfinished
- D-035 · An email caused by an admin's action to someone not on the site is bilingual
- D-036 · A banned user can log in and see why, and nothing else
- D-037 · One forbidden-word list, single words, stored without capitals or diacritics
- D-038 · A quiz with a forbidden word is saved, flagged for review and named to the host
- D-039 · An admin approves or rejects a flagged quiz; a rejection is final until the host asks again
- D-040 · Adding a forbidden word scans the approved quizzes in the background
- D-041 · An admin lands on a dashboard, and the menu gets an Admin section
- D-042 · The Pending reviews entry in the admin menu carries a count marker

### [Stack and tooling](decisions/stack-and-tooling.md)
- D-012 · TypeScript on frontend and backend
- D-013 · Fastify, Socket.IO, Vitest
- D-014 · One repository, three packages
- D-019 · All code runs in Docker, in development and in production
- D-020 · npm workspaces on Node 24
- D-021 · React Router for page navigation
- D-024 · Playwright for browser tests and screenshots
- D-025 · The CI quality gate
- D-026 · Production: one Azure VM, Docker Compose, Caddy, deploy on push to master

### [Timing and scoring](decisions/timing-and-scoring.md)
- D-002 · A slow connection must not cost the fast-answer bonus
- D-006 · The server's clock decides
- D-009 · Capped latency compensation
- D-010 · One answer per device, in arrival order

---
