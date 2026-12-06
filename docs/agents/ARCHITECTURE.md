# Architecture — PingPint

<!-- graffino-agentic:begin v1 -->
> How this repo is built, generated from the code at backfill and kept current by
> whoever changes the structure. The code wins: when this page is wrong, fix it.
<!-- graffino-agentic:end -->

## Overview
No code exists yet. This page shows only what is decided (D-001, D-003, D-012 to D-015).

```text
browser: React + Vite app  <-- WebSocket (Socket.IO) -->  cloud: Node.js server (Fastify)  -->  PostgreSQL (via Prisma)
```

## Parts
| Part | Path | Responsibility | Talks to |
|---|---|---|---|
| Frontend | `apps/web` (not created) | UI for player, host and admin | backend |
| Backend | `apps/server` (not created) | game and platform logic | frontend, database |
| Database | not created | stored data | backend |
| Shared code | `packages/shared` (not created) | types used by both | frontend, backend |

## Data flow
States: lobby, question, results, leaderboard, final (D-008). Time is decided by the server (D-006). Details are open (Q-008).

## State and storage
A running game's state lives in server memory and is saved to PostgreSQL (D-015). What else is saved is open (Q-010).

## Configuration
None yet.

## Build, deploy, runtime
Not defined yet (Q-012).

## Boundaries
Roles: player, host, admin (D-005). Players join without an account (D-017). Personal data rules are open (Q-013).
