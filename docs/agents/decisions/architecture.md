# Decisions: architecture

## D-001 · Stack: React + Vite, Node.js, PostgreSQL + Prisma
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** Build the frontend with React and Vite, the backend with Node.js, the database with PostgreSQL and Prisma.
- **Why:** The user named this stack, with average web development experience.
- **Rejected:** none discussed
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high
- **Confirmed:** 2026-12-14

## D-003 · Cloud server that tolerates poor connections
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** The server runs in the cloud. A game tolerates slow or dropping connections. A game with no internet at all is not required.
- **Why:** Venue connectivity can be poor.
- **Rejected:** a local server in the venue for fully offline games; offline mode in later stages
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high

## D-007 · WebSocket with a fallback
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** Live communication uses WebSocket with a fallback transport.
- **Why:** Venue networks are unreliable and some block WebSocket.
- **Rejected:** plain polling only
- **Evidence:** user approval in the chat, 2026-12-06; `docs/REQUIREMENTS.md` (Cerințe tehnice)
- **Source:** user · confidence high

## D-008 · Server-controlled game states
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The server owns the game state machine: lobby, question, results, leaderboard, final. Transitions are validated. Every invalid transition has a test.
- **Why:** Clients must not be able to move a game into a wrong state.
- **Rejected:** state held by the host's browser
- **Evidence:** user approval in the chat, 2026-12-06; `docs/REQUIREMENTS.md` (Cerințe tehnice)
- **Source:** user · confidence high

## D-011 · State recovers from the server
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** Host and player screens recover their state from the server after a refresh or a reconnect.
- **Why:** A lost connection must not break the game.
- **Rejected:** state kept only in the browser
- **Evidence:** user approval in the chat, 2026-12-06; `docs/REQUIREMENTS.md` (Cerințe funcționale, Cerințe tehnice)
- **Source:** user · confidence high

## D-015 · Game state in memory, saved to PostgreSQL
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** A running game's state is held in server memory and saved to PostgreSQL.
- **Why:** One process is enough for 100 players.
- **Rejected:** state only in the database
- **Evidence:** user answer "yes" to the Q-014 recommendation, 2026-12-06
- **Source:** user · confidence high

## D-023 · Accounts: email and password, 48-hour JWT in an HttpOnly cookie
- **Status:** superseded-by D-032
- **Date:** 2026-12-08
- **Rule:** Hosts and admins log in with email and password; players have no account. The server signs a JWT (`userId`, `role`) valid 48 hours into an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production). Passwords are hashed with bcryptjs (10 rounds), have at least 8 characters with a capital and a number, and at most 72 bytes. Emails are trimmed and lowercased first. Login is limited to 10 attempts per minute per IP. Input is validated with zod. The web app reaches the server through `/api` on its own address.
- **Why:** The user's answers to issue #6; a script cannot read an HttpOnly cookie.
- **Rejected:** token in localStorage; refresh tokens; CORS between two addresses
- **Evidence:** issue #6 and the user's answers and plan approval in the chat, 2026-12-08
- **Source:** user · confidence high

## D-027 · Email verification before the first login
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** A new account must confirm its email before it can log in; registering does not log in. The email holds a link `/verify?token=…` with 32 random bytes; the link works once, for 1 hour, and only the newest link of an account works. Only the SHA-256 hash of a token is stored (`EmailToken` table, reusable for password reset). Registering and resending are limited to once per 30 seconds per email address, and every route that sends email to 5 requests a minute per client address; resending never reveals whether an account exists, and answers before the email is prepared. Mail goes through Gmail SMTP with nodemailer, in the language of the screen that asked for it (D-029). SMTP settings come only from `.env`. Development and browser tests send to Mailpit. Accounts created before this change count as verified. After confirming, the user logs in with their password. An account exists only once its email is confirmed: until then it is a pending sign-up (a `User` row with `emailVerifiedAt` empty). Registering again with a pending email changes nothing while its link still works (the answer is the usual "check your email"), so nobody can put their password on someone else's address; once the link has expired, it replaces the name and password and sends a new link; logging in to a pending sign-up with the right password still shows "confirm your email first". Links that expired over 7 days ago and sign-ups not confirmed or changed for 7 days are deleted, when the server starts and then hourly. The token pages send `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer`, and the web app takes the token out of the address bar once read.
- **Why:** The user's answers in the chat, 2026-12-10.
- **Rejected:** a 6-digit code; logging in before verifying; token columns on `User`; logging in automatically from the link
- **Evidence:** plan approved in the chat, 2026-12-10; pending sign-ups clarified by the user, 2026-12-10; review of PR #14 and the user's answers, 2026-12-10
- **Source:** user · confidence high
- **Confirmed:** 2026-12-14

## D-028 · Password reset by email
- **Status:** superseded-by D-033
- **Date:** 2026-12-10
- **Rule:** "Forgot your password?" asks for the email. If no confirmed, active account has it, the user is told so (pending sign-ups are not accounts, D-027). Otherwise the server emails a link `/reset-password?token=…` (in the language of the screen that asked, D-029) that works once, for 1 hour; only the newest reset link works. Tokens are stored hashed in `EmailToken` with a `purpose`, so a confirmation link is never a reset link and the other way round. Asking for a link is limited to once a minute per email address and 5 requests a minute per client address. Opening the link only checks it, and the web app takes the token out of the address bar once read; the link is used when the new password is saved. A link of an account disabled after it was sent no longer works. The new password follows the registration rules and must differ from the current one. Saving it sets `User.passwordChangedAt`: every session issued before then is refused, the user gets a "password changed" email in the language of the screen that saved it, and the page shows "Password changed" with a Log in button.
- **Why:** The user's answers in the chat, 2026-12-10 (issue #13).
- **Rejected:** the same answer for unknown emails; logging in automatically after the reset; using up the link when it is opened; allowing the same password again
- **Evidence:** issue #13 and the user's answers in the chat, 2026-12-10; review of PR #15, 2026-12-10
- **Source:** user · confidence high

## D-031 · The first admin comes from the environment
- **Status:** approved
- **Date:** 2026-12-20
- **Rule:** When the server starts it creates or updates the account named by `ADMIN_EMAIL` and `ADMIN_PASSWORD` (and optional `ADMIN_USERNAME`): role admin, active, confirmed, with that password. A changed password applies at the next start and ends older sessions; an existing account with that email is taken over and keeps its quizzes. Other admins are not demoted when `ADMIN_EMAIL` changes. Missing or invalid values are logged and the server still starts. This admin cannot be demoted and cannot reset the password by email; admins promoted by others can. An admin may promote confirmed users and demote admins, but not themselves.
- **Why:** The user's answers in the chat, 2026-12-20.
- **Rejected:** demoting other admins when `.env` changes; refusing to start on a bad value
- **Evidence:** user's answers and plan approval in the chat, 2026-12-20
- **Source:** user · confidence high
- **Confirmed:** 2026-12-20

## D-032 · Accounts: email or username and password, 48-hour JWT in an HttpOnly cookie
- **Status:** approved
- **Date:** 2026-12-20
- **Rule:** Hosts and admins log in with email or username, and password (a username has no "@"; only the admin of D-031 gets one for now); players have no account. The server signs a JWT (`userId`, `role`) valid 48 hours into an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production). Passwords are hashed with bcryptjs (10 rounds), have at least 8 characters with a capital and a number, and at most 72 bytes. Emails and usernames are trimmed and lowercased first. Login is limited to 10 attempts per minute per IP. Input is validated with zod. The web app reaches the server through `/api` on its own address.
- **Why:** The user wants to log in to the first admin account with a username too.
- **Rejected:** token in localStorage; refresh tokens; CORS between two addresses
- **Evidence:** user's answers and plan approval in the chat, 2026-12-20
- **Source:** user · confidence high
- **Confirmed:** 2026-12-20

## D-033 · Password reset by email, except for the admin from the environment
- **Status:** approved
- **Date:** 2026-12-20
- **Rule:** "Forgot your password?" asks for the email. If no confirmed, active account has it, or it is the `ADMIN_EMAIL` account (D-031), the user is told so (pending sign-ups are not accounts, D-027). Otherwise the server emails a link `/reset-password?token=…` (in the language of the screen that asked, D-029) that works once, for 1 hour; only the newest reset link works. Tokens are stored hashed in `EmailToken` with a `purpose`, so a confirmation link is never a reset link and the other way round. Asking for a link is limited to once a minute per email address and 5 requests a minute per client address. Opening the link only checks it, and the web app takes the token out of the address bar once read; the link is used when the new password is saved. A link of an account disabled after it was sent no longer works. The new password follows the registration rules and must differ from the current one. Saving it sets `User.passwordChangedAt`: every session issued before then is refused, the user gets a "password changed" email in the language of the screen that saved it, and the page shows "Password changed" with a Log in button.
- **Why:** That admin's password is managed in `.env`.
- **Rejected:** the same answer for unknown emails; logging in automatically after the reset; using up the link when it is opened; allowing the same password again
- **Evidence:** user's answers and plan approval in the chat, 2026-12-20
- **Source:** user · confidence high
- **Confirmed:** 2026-12-20
