# Architecture — PingPint

<!-- graffino-agentic:begin v1 -->
> How this repo is built, generated from the code at backfill and kept current by
> whoever changes the structure. The code wins: when this page is wrong, fix it.
<!-- graffino-agentic:end -->

## Overview
No code exists yet. This page shows only what is decided (D-001, D-003).

```text
browser: React + Vite app  <-- internet -->  cloud: Node.js server  -->  PostgreSQL (via Prisma)
```

## Parts
| Part | Path | Responsibility | Talks to |
|---|---|---|---|
| Frontend | not created | UI for player, host and admin | backend |
| Backend | not created | game and platform logic | frontend, database |
| Database | not created | stored data | backend |

## Data flow
Not defined yet (Q-004, Q-008).

## State and storage
Not defined yet (Q-010).

## Configuration
None yet.

## Build, deploy, runtime
Not defined yet (Q-012, Q-014).

## Boundaries
Roles: player, host, admin (D-005). Personal data rules are open (Q-013).
