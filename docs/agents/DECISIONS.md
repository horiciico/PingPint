# Decisions — PingPint

<!-- graffino-agentic:begin v1 -->
> Constraints the code must obey. Status: `approved` (obey) · `proposed` (do not
> build on it) · `superseded-by <ID>` (kept to explain old code).
> Adding or changing an entry needs the user's OK (AGENTS.md → The gate).
<!-- graffino-agentic:end -->

## Index
- D-001 · Stack: React + Vite, Node.js, PostgreSQL + Prisma
- D-002 · A slow connection must not cost the fast-answer bonus
- D-003 · Cloud server that tolerates poor connections
- D-004 · Romanian and English
- D-005 · Three roles: player, host, admin

---

## D-001 · Stack: React + Vite, Node.js, PostgreSQL + Prisma
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** Build the frontend with React and Vite, the backend with Node.js, the database with PostgreSQL and Prisma.
- **Why:** The user named this stack, with average web development experience.
- **Rejected:** none discussed
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high

## D-002 · A slow connection must not cost the fast-answer bonus
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** Speed scoring compensates for network latency.
- **Why:** Bad venue Wi-Fi must not make a player lose the fast-answer bonus; this sets PingPint apart.
- **Rejected:** none discussed
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high

## D-003 · Cloud server that tolerates poor connections
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** The server runs in the cloud. A game tolerates slow or dropping connections. A game with no internet at all is not required.
- **Why:** Venue connectivity can be poor.
- **Rejected:** a local server in the venue for fully offline games; offline mode in later stages
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high

## D-004 · Romanian and English
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** The platform supports Romanian and English.
- **Why:** The user's language requirement.
- **Rejected:** none discussed
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high

## D-005 · Three roles: player, host, admin
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** Accounts and permissions use the roles player, host and admin.
- **Why:** The user named these roles.
- **Rejected:** none discussed
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high
