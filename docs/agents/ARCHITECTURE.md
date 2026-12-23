# Architecture — PingPint

<!-- graffino-agentic:begin v1 -->
> How this repo is built, generated from the code at backfill and kept current by
> whoever changes the structure. The code wins: when this page is wrong, fix it.
<!-- graffino-agentic:end -->

## Overview
Accounts (`apps/server/src/auth`), the admin API (`apps/server/src/admin`, C-017, C-019; adding a forbidden word starts a background scan of the approved quizzes, `quizzes/recheck.ts`, D-040) and the quiz API (`apps/server/src/quizzes`, C-018) exist; the host dashboard and the quiz editor (`apps/web/src/pages/Dashboard.tsx`, `QuizEditor.tsx`) use that API. No game logic yet. Decisions: D-001, D-003, D-012 to D-015, D-019, D-021.

```text
browser: React + Vite app  <-- WebSocket (Socket.IO) -->  cloud: Node.js server (Fastify)  -->  PostgreSQL (via Prisma)
```

## Parts
| Part | Path | Responsibility | Talks to |
|---|---|---|---|
| Frontend | `apps/web` | UI for player, host and admin | backend |
| Backend | `apps/server` | game and platform logic | frontend, database |
| Database | PostgreSQL container `db` (Prisma schema in `apps/server/prisma`: `User`, `EmailToken`, `Quiz`, `Question`, `AnswerOption`) | stored data | backend |
| Shared code | `packages/shared` | types used by both | frontend, backend |

### Web pages
Placeholder pages: a heading and a line on what the page is for. They carry no design and no `DS-` entry; each gets one when its mock is confirmed. Routes are in `apps/web/src/routes.tsx`, the sitemap in `apps/web/src/navLinks.ts`.

| Address | Page | For |
|---|---|---|
| `/` | Home | enter a game code and a name |
| `/play/:code` | Player game | the player's phone during a game |
| `/login`, `/register` | Log in, Create account | anyone can host (D-017) |
| `/host` | Host dashboard | my quizzes (DS-011); past events later |
| `/host/quizzes/:id` | Quiz editor | questions with 2 to 4 answers (DS-012); rounds and CSV import later |
| `/host/games/:id` | Host game control | code and QR, running the questions |
| `/display/:code` | Projection screen | live leaderboard for the projector |
| `/host/events/:id` | Event results | results, history, statistics |
| `/admin` | AdminDashboard | the admin's landing page: quizzes waiting for review, a live-sessions placeholder, new users of the last 7 days with a bar per day (DS-027, D-041, C-019) |
| `/admin/users` | Admin | paged list of all users; making an admin or a host (DS-013); deleting an account with a reason (DS-017); banning and lifting a ban (DS-018); more later |
| `/admin/users/:id` | AdminUserQuizzes | a user's quizzes, paged (DS-014) |
| `/admin/quizzes/:id` | AdminQuiz | a quiz with its questions and answers; the admin can delete it with a reason (DS-015, DS-016), and approve or reject it while it waits for review (DS-024, D-039) |
| `/admin/words` | AdminWords | the forbidden-word list: add, search, remove (DS-020, D-037) |
| `/admin/review` | AdminReview | the quizzes that wait for a decision, oldest first, with the words found; the count is on this page (DS-023, D-039) |
| anything else | Page not found | |
| every address, for a banned user | Banned | only the banned screen, no menu and no links (DS-019, D-036) |

**Access (D-032):** `/`, `/play/:code`, `/display/:code`, `/login` and `/register` are public. `/host/*` needs a logged-in host or admin; `/admin/*` needs an admin. The web routes only decide what is shown; the server checks each protected request (`requireAuth`, `requireAdmin`).

## Data flow
States: lobby, question, results, leaderboard, final (D-008). Time is decided by the server (D-006). Details are open (Q-008).

## State and storage
A running game's state lives in server memory and is saved to PostgreSQL (D-015). What else is saved is open (Q-010).

## Configuration
| Name | Where set | Used by | Notes |
|---|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `.env` (from `.env.example`) | `db`, and `DATABASE_URL` | development values only |
| `DATABASE_URL` | Compose, built from the three above | server, Prisma | |
| `HOST`, `PORT` | Compose | server | defaults 0.0.0.0 and 3000 |
| `JWT_SECRET` | `.env` | server | signs the login cookie; required (D-023) |

## Build, deploy, runtime
Everything runs in Docker (D-019). `docker-compose.yml` runs `db`, `server` and `web` for development with live reload. `docker-compose.prod.yml` runs the production images: the server compiled and run by Node as a non-root user, the site built by Vite and served by nginx. The Dockerfiles (`apps/*/Dockerfile`) have `dev` and `prod` targets. The database is not published to the host. Where it is hosted is open (Q-012).

## Boundaries
Roles: player, host, admin (D-005). Players join without an account (D-017). Personal data rules are open (Q-013).
