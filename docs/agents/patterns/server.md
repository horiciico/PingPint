# Patterns: server

## PATTERN-001 · Outside services are passed into buildApp
- **Status:** candidate
- **Date:** 2026-12-10
- **How:** A service that reaches outside the process (the mailer, and later others) is a function passed into `buildApp`. `buildApp` has a safe default that fails loudly when used (`noMailer`); `index.ts` builds the real one from the environment. Tests pass a fake that records the calls.
- **Example:** `buildApp({ mailer: async (mail) => void mails.push(mail) })` in `auth.test.ts`; `buildApp({ mailer: smtpMailer(process.env) })` in `index.ts`.
- **Why:** Tests need no SMTP server and can read what would have been sent; a missing setup fails at the edge, not deep inside a route.
- **Evidence:** `apps/server/src/app.ts` (`mailer`, like `jwtSecret`), `apps/server/src/auth/mail.ts`, `apps/server/src/auth/auth.test.ts`
- **Source:** agent · confidence medium
- **Confirmed:** 2026-12-21

## PATTERN-003 · Every query on a user's data is limited to that user
- **Status:** candidate
- **Date:** 2026-12-14
- **How:** The `where` of each read, update and delete carries `ownerId: request.user.id`. No match is answered `404`, the same for someone else's row as for a missing one. A change with several statements first updates the owned row inside the transaction, which also makes two saves wait for each other.
- **Example:** `owned()` and the `PUT` route in `apps/server/src/quizzes/routes.ts`
- **Why:** There is no separate ownership check to forget, and ids reveal nothing.
- **Evidence:** `apps/server/src/quizzes/routes.ts`, `quizzes.test.ts`
- **Source:** agent · confidence medium
- **Confirmed:** 2026-12-20


## PATTERN-005 · A list that can grow is paged by the server
- **Status:** candidate
- **Date:** 2026-12-20
- **How:** The list route takes `?page=N` (whole number from 1, anything else `400`), counts the rows, reads one page with `skip`/`take` and a total order (`createdAt` then `id`), and answers `{ items, page, pages, total }`. A page past the end gives the last page, with its real number, so the screen has no empty page to handle. The screen keeps the last page that arrived while the next one loads or fails.
- **Example:** `GET /api/admin/users` in `apps/server/src/admin/routes.ts`, `pages/Admin.tsx`
- **Why:** The same rules for every paged list; no empty-page case; a failed page keeps the list.
- **Evidence:** `apps/server/src/admin/`, `apps/web/src/pages/Admin.tsx`, plan approved 2026-12-20
- **Source:** agent · confidence medium
- **Confirmed:** 2026-12-20

