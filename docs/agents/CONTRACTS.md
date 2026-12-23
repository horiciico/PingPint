# Contracts — PingPint

<!-- graffino-agentic:begin v1 -->
> Promises across a boundary. **Provided:** this repo owns the contract; the text
> lives here only. **Consumed:** a link to the provider's entry plus the fields this
> repo relies on. **External:** what we rely on from a third-party service.
> Changing a provided contract is a PROPOSAL (AGENTS.md → The gate) and the plan
> lists the consumers' files too. Status: `approved` · `proposed` · `superseded-by`.
<!-- graffino-agentic:end -->

## Index
- C-001 · Auth HTTP API · provided · _superseded-by C-002_
- C-002 · Auth HTTP API with email verification · provided · _superseded-by C-003_
- C-003 · Auth HTTP API with email verification and password reset · provided · _superseded-by C-004_
- C-004 · Auth HTTP API with error codes · provided · _superseded-by C-005_
- C-005 · Auth HTTP API with the language of the emails · provided · _superseded-by C-007_
- C-006 · Quiz HTTP API · provided · _superseded-by C-016_
- C-016 · Quiz HTTP API with review · provided · _superseded-by C-018_
- C-007 · Auth HTTP API with username login · provided · _superseded-by C-014_
- C-014 · Auth HTTP API with the ban · provided
- C-008 · Admin HTTP API · provided · _superseded-by C-009_
- C-009 · Admin HTTP API with role changes · provided · _superseded-by C-010_
- C-010 · Admin HTTP API with read-only quizzes · provided · _superseded-by C-011_
- C-011 · Admin HTTP API with quiz deletion · provided · _superseded-by C-012_
- C-012 · Admin HTTP API with account deletion · provided · _superseded-by C-013_
- C-017 · Admin HTTP API with the review queue · provided
- C-018 · Quiz HTTP API with review decisions · provided
- C-019 · Admin stats API · provided
- C-013 · Admin HTTP API with bans · external · _superseded-by C-015_
- C-015 · Admin HTTP API with forbidden words · external · _superseded-by C-017_

---

## Provided

## C-001 · Auth HTTP API
- **Status:** superseded-by C-002
- **Date:** 2026-12-08
- **Provider:** `apps/server/src/auth/`. **Consumer:** `apps/web/src/auth/`.
- **Interface:** the four endpoints and the user object below.
- **User object:** `{ id, email, name, role: "HOST" | "ADMIN" }`. Never the password hash.
- `POST /api/auth/register` `{ name, email, password }` → `201 { user }` + session cookie · `400` · `409` email taken
- `POST /api/auth/login` `{ email, password }` → `200 { user }` + session cookie · `400` · `401` · `429`
- `POST /api/auth/logout` → `204`, cookie cleared
- `GET /api/auth/me` → `200 { user }` · `401`
- **Errors:** `{ message, errors?: { field: message } }`; `message` is shown to the user. `429` also sends `retry-after` (seconds).
- **Cookie:** `pp_session`, see D-023.
- **Evidence:** issue #6; plan approved in the chat, 2026-12-08

## C-002 · Auth HTTP API with email verification
- **Status:** superseded-by C-003
- **Date:** 2026-12-10
- **Provider:** `apps/server/src/auth/`. **Consumer:** `apps/web/src/auth/`, `apps/web/src/pages/`.
- **Interface:** the endpoints and the user object below (D-023, D-027).
- **User object:** `{ id, email, name, role: "HOST" | "ADMIN" }`. Never the password hash.
- `POST /api/auth/register` `{ name, email, password }` → `201 { email }`, no cookie; sends the verification email; a pending (unconfirmed) sign-up with the same email is left unchanged, with no email, while its link works, and replaced after · `400` · `409` email of a confirmed or disabled account · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/login` `{ email, password }` → `200 { user }` + session cookie · `400` · `401` · `403 { message, reason: "unverified" }` (right password, email not confirmed) · `429`
- `POST /api/auth/verify` `{ token }` → `200 {}` · `400` link expired, already used or unknown
- `POST /api/auth/resend-verification` `{ email }` → `204` always (also for unknown or confirmed emails), before the email is prepared · `400` · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/logout` → `204`, cookie cleared
- `GET /api/auth/me` → `200 { user }` · `401`
- **Errors:** `{ message, errors?: { field: message } }`; `message` is shown to the user. `429` also sends `retry-after` (seconds).
- **Cookie:** `pp_session`, see D-023.
- **Evidence:** plan approved in the chat, 2026-12-10

## C-003 · Auth HTTP API with email verification and password reset
- **Status:** superseded-by C-004
- **Date:** 2026-12-10
- **Provider:** `apps/server/src/auth/`. **Consumer:** `apps/web/src/auth/`, `apps/web/src/pages/`.
- **Interface:** the endpoints and the user object below (D-023, D-027, D-028).
- **User object:** `{ id, email, name, role: "HOST" | "ADMIN" }`. Never the password hash.
- `POST /api/auth/register` `{ name, email, password }` → `201 { email }`, no cookie; sends the verification email; a pending (unconfirmed) sign-up with the same email is left unchanged, with no email, while its link works, and replaced after · `400` · `409` email of a confirmed or disabled account · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/login` `{ email, password }` → `200 { user }` + session cookie · `400` · `401` · `403 { message, reason: "unverified" }` (right password, email not confirmed) · `429`
- `POST /api/auth/verify` `{ token }` → `200 {}` · `400` link expired, already used or unknown
- `POST /api/auth/resend-verification` `{ email }` → `204` always (also for unknown or confirmed emails), before the email is prepared · `400` · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/forgot-password` `{ email }` → `204` reset link sent · `400` · `404 { message, errors: { email } }` no confirmed account with this email · `429` (one per minute per email, 5 a minute per client address)
- `POST /api/auth/reset-password/check` `{ token }` → `200 {}` · `400` link expired, used or unknown, or account disabled (the link is not used up)
- `POST /api/auth/reset-password` `{ token, password }` → `200 {}`, sessions issued before are refused from now on · `400` link expired, used or unknown, or account disabled · `400 { errors: { password } }` password breaks the rules or equals the current one
- `POST /api/auth/logout` → `204`, cookie cleared
- `GET /api/auth/me` → `200 { user }` · `401` (also for a session issued before the last password change)
- **Errors:** `{ message, errors?: { field: message } }`; `message` is shown to the user. `429` also sends `retry-after` (seconds).
- **Cookie:** `pp_session`, see D-023.
- **Evidence:** issue #13 and the user's answers in the chat, 2026-12-10

## C-004 · Auth HTTP API with error codes
- **Status:** superseded-by C-005
- **Date:** 2026-12-14
- **Provider:** `apps/server/src/auth/`. **Consumer:** `apps/web/src/auth/`, `apps/web/src/pages/`.
- **Interface:** the endpoints and the user object below (D-023, D-027, D-028, D-029).
- **User object:** `{ id, email, name, role: "HOST" | "ADMIN" }`. Never the password hash.
- `POST /api/auth/register` `{ name, email, password }` → `201 { email }`, no cookie; sends the verification email; a pending (unconfirmed) sign-up with the same email is left unchanged, with no email, while its link works, and replaced after · `400` · `409` email of a confirmed or disabled account · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/login` `{ email, password }` → `200 { user }` + session cookie · `400` · `401` · `403 { code: "unverified", message, reason: "unverified" }` (right password, email not confirmed) · `429`
- `POST /api/auth/verify` `{ token }` → `200 {}` · `400` link expired, already used or unknown
- `POST /api/auth/resend-verification` `{ email }` → `204` always (also for unknown or confirmed emails), before the email is prepared · `400` · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/forgot-password` `{ email }` → `204` reset link sent · `400` · `404 { code, message, errors: { email }, errorCodes: { email } }` no confirmed account with this email · `429` (one per minute per email, 5 a minute per client address)
- `POST /api/auth/reset-password/check` `{ token }` → `200 {}` · `400` link expired, used or unknown, or account disabled (the link is not used up)
- `POST /api/auth/reset-password` `{ token, password }` → `200 {}`, sessions issued before are refused from now on · `400` link expired, used or unknown, or account disabled · `400 { errors: { password } }` password breaks the rules or equals the current one
- `POST /api/auth/logout` → `204`, cookie cleared
- `GET /api/auth/me` → `200 { user }` · `401` (also for a session issued before the last password change)
- **Errors:** `{ code, message, errors?: { field: message }, errorCodes?: { field: code } }`. The codes are `ErrorCode` in `packages/shared/src/errors.ts`; the web app shows its own text for them and never `message`, which is English for logs and other callers. `429` also sends `retry-after` (seconds).
- **Cookie:** `pp_session`, see D-023.
- **Evidence:** plan approved in the chat, 2026-12-14

## C-005 · Auth HTTP API with the language of the emails
- **Status:** superseded-by C-007
- **Date:** 2026-12-14
- **Provider:** `apps/server/src/auth/`. **Consumer:** `apps/web/src/auth/`, `apps/web/src/pages/`.
- **Interface:** the endpoints and the user object below (D-023, D-027, D-028, D-029).
- **User object:** `{ id, email, name, role: "HOST" | "ADMIN" }`. Never the password hash.
- `POST /api/auth/register` `{ name, email, password, language }` → `201 { email }`, no cookie; sends the verification email; a pending (unconfirmed) sign-up with the same email is left unchanged, with no email, while its link works, and replaced after · `400` · `409` email of a confirmed or disabled account · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/login` `{ email, password }` → `200 { user }` + session cookie · `400` · `401` · `403 { code: "unverified", message, reason: "unverified" }` (right password, email not confirmed) · `429`
- `POST /api/auth/verify` `{ token }` → `200 {}` · `400` link expired, already used or unknown
- `POST /api/auth/resend-verification` `{ email, language }` → `204` always (also for unknown or confirmed emails), before the email is prepared · `400` · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/forgot-password` `{ email, language }` → `204` reset link sent · `400` · `404 { code, message, errors: { email }, errorCodes: { email } }` no confirmed account with this email · `429` (one per minute per email, 5 a minute per client address)
- `POST /api/auth/reset-password/check` `{ token }` → `200 {}` · `400` link expired, used or unknown, or account disabled (the link is not used up)
- `POST /api/auth/reset-password` `{ token, password, language }` → `200 {}`, sessions issued before are refused from now on · `400` link expired, used or unknown, or account disabled · `400 { errors: { password } }` password breaks the rules or equals the current one
- `POST /api/auth/logout` → `204`, cookie cleared
- `GET /api/auth/me` → `200 { user }` · `401` (also for a session issued before the last password change)
- **Language:** `"ro"` or `"en"`, required on the four requests above; the email is written in it (D-029). Missing or anything else: `400` with `errorCodes.language`.
- **Errors:** `{ code, message, errors?: { field: message }, errorCodes?: { field: code } }`. The codes are `ErrorCode` in `packages/shared/src/errors.ts`; the web app shows its own text for them and never `message`, which is English for logs and other callers. `429` also sends `retry-after` (seconds).
- **Cookie:** `pp_session`, see D-023.
- **Evidence:** plan approved in the chat, 2026-12-14 (no default language: the user's correction)

## C-006 · Quiz HTTP API
- **Status:** superseded-by C-016
- **Date:** 2026-12-14
- **Provider:** `apps/server/src/quizzes/`. **Consumer:** `apps/web/src/quizzes/api.ts`, used by `pages/Dashboard.tsx` and `pages/QuizEditor.tsx`.
- **Interface:** the endpoints below (D-023, D-030). Types and limits: `packages/shared/src/quiz.ts`.
- All need a session (`401`), and work only on the signed-in user's own quizzes. Someone else's, unknown or malformed id: `404 { code: "quiz_not_found", message }`.
- `GET /api/quizzes` → `200 { quizzes: [{ id, title, description, createdAt, updatedAt, _count: { questions } }] }`, the last changed first
- `POST /api/quizzes` `{ title?, description? }` → `201 { quiz }` · `400`
- `GET /api/quizzes/:id` → `200 { quiz }` · `404`
- `PUT /api/quizzes/:id` `{ title?, description?, questions: [{ text?, timeLimitSec?, points?, options?: [{ text?, isCorrect? }] }] }` → `200 { quiz }` · `400` · `404`. Replaces the whole quiz in one transaction: what is left out takes its default, and questions and options get new ids.
- `DELETE /api/quizzes/:id` → `204` · `404`
- **Quiz object:** `{ id, title, description, createdAt, updatedAt, questions: [{ id, position, text, timeLimitSec, points, options: [{ id, position, text, isCorrect }] }] }`. `position` counts from 0 in the order sent.
- **Defaults and limits:** texts are trimmed and may be empty (`title` and `text` default to `""`, `description` to `null`). Title 100 characters, description 500, question 300, option 200. At most 100 questions, 4 options each, one marked correct. `timeLimitSec` 5 to 120, default 20; `points` 1 to 10000, default 1000.
- **Errors:** as in C-005; a field is named by its path, such as `questions.0.options.1.text`.
- **Evidence:** plan approved in the chat, 2026-12-14
- **Confirmed:** 2026-12-14

## C-016 · Quiz HTTP API with review
- **Status:** superseded-by C-018
- **Date:** 2026-12-22
- **Provider:** `apps/server/src/quizzes/`. **Consumer:** `apps/web/src/quizzes/api.ts`, used by `pages/Dashboard.tsx` and `pages/QuizEditor.tsx`.
- **Interface:** the endpoints below (D-023, D-030, D-038). Types and limits: `packages/shared/src/quiz.ts`.
- All need a session (`401`), and work only on the signed-in user's own quizzes. Someone else's, unknown or malformed id: `404 { code: "quiz_not_found", message }`.
- `GET /api/quizzes` → `200 { quizzes: [{ id, title, description, review, createdAt, updatedAt, _count: { questions } }] }`, the last changed first
- `POST /api/quizzes` `{ title?, description? }` → `201 { quiz, flaggedWords }` · `400`
- `GET /api/quizzes/:id` → `200 { quiz }` · `404`
- `PUT /api/quizzes/:id` `{ title?, description?, questions: [{ text?, timeLimitSec?, points?, options?: [{ text?, isCorrect? }] }] }` → `200 { quiz, flaggedWords }` · `400` · `404`. Replaces the whole quiz in one transaction: what is left out takes its default, and questions and options get new ids.
- `DELETE /api/quizzes/:id` → `204` · `404`
- **Review (D-038):** every save (`POST`, `PUT`) checks the whole quiz (title, description, questions, answers) against the forbidden-word list (`findForbidden`, `quizTexts` in `packages/shared/src/words.ts`) in the same transaction. `review` is `"APPROVED"` or `"PENDING_REVIEW"`. A match sets `PENDING_REVIEW`, also on a quiz that was approved; no match sets `APPROVED`. `flaggedWords` is the list of listed words found on that save, normalized, each once (an empty list when none); it is not stored. A quiz is saved either way.
- **Quiz object:** `{ id, title, description, review, createdAt, updatedAt, questions: [{ id, position, text, timeLimitSec, points, options: [{ id, position, text, isCorrect }] }] }`. `position` counts from 0 in the order sent.
- **Defaults and limits:** texts are trimmed and may be empty (`title` and `text` default to `""`, `description` to `null`). Title 100 characters, description 500, question 300, option 200. At most 100 questions, 4 options each, one marked correct. `timeLimitSec` 5 to 120, default 20; `points` 1 to 10000, default 1000.
- **Errors:** as in C-005; a field is named by its path, such as `questions.0.options.1.text`.
- **Evidence:** plan approved in the chat, 2026-12-22; replaces C-006, which has the same routes without `review` and `flaggedWords`. Admin reads (C-015) return the quiz object with `review` too.
- **Confirmed:** 2026-12-22


## C-007 · Auth HTTP API with username login
- **Status:** superseded-by C-014
- **Date:** 2026-12-20
- **Provider:** `apps/server/src/auth/`. **Consumer:** `apps/web/src/auth/`, `apps/web/src/pages/`.
- **Interface:** the endpoints and the user object below (D-027, D-029, D-031, D-032, D-033).
- **User object:** `{ id, email, name, role: "HOST" | "ADMIN" }`. Never the password hash.
- `POST /api/auth/register` `{ name, email, password, language }` → `201 { email }`, no cookie; sends the verification email; a pending (unconfirmed) sign-up with the same email is left unchanged, with no email, while its link works, and replaced after · `400` · `409` email of a confirmed or disabled account · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/login` `{ email, password }` (`email` holds an email or a username; empty: `errorCodes.email` = `login_required`) → `200 { user }` + session cookie · `400` · `401` · `403 { code: "unverified", message, reason: "unverified" }` (right password, email not confirmed) · `429`
- `POST /api/auth/verify` `{ token }` → `200 {}` · `400` link expired, already used or unknown
- `POST /api/auth/resend-verification` `{ email, language }` → `204` always (also for unknown or confirmed emails), before the email is prepared · `400` · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/forgot-password` `{ email, language }` → `204` reset link sent · `400` · `404 { code, message, errors: { email }, errorCodes: { email } }` no confirmed account with this email, also for the `ADMIN_EMAIL` account · `429` (one per minute per email, 5 a minute per client address)
- `POST /api/auth/reset-password/check` `{ token }` → `200 {}` · `400` link expired, used or unknown, or account disabled (the link is not used up)
- `POST /api/auth/reset-password` `{ token, password, language }` → `200 {}`, sessions issued before are refused from now on · `400` link expired, used or unknown, or account disabled · `400 { errors: { password } }` password breaks the rules or equals the current one
- `POST /api/auth/logout` → `204`, cookie cleared
- `GET /api/auth/me` → `200 { user }` · `401` (also for a session issued before the last password change)
- **Language:** `"ro"` or `"en"`, required on the four requests above; the email is written in it (D-029). Missing or anything else: `400` with `errorCodes.language`.
- **Errors:** `{ code, message, errors?: { field: message }, errorCodes?: { field: code } }`. The codes are `ErrorCode` in `packages/shared/src/errors.ts`; the web app shows its own text for them and never `message`, which is English for logs and other callers. `429` also sends `retry-after` (seconds).
- **Cookie:** `pp_session`, see D-032.
- **Evidence:** plan approved in the chat, 2026-12-20
- **Confirmed:** 2026-12-20

## C-014 · Auth HTTP API with the ban
- **Status:** approved
- **Date:** 2026-12-21
- **Provider:** `apps/server/src/auth/`. **Consumer:** `apps/web/src/auth/`, `apps/web/src/pages/`.
- **Interface:** the endpoints and the user object below (D-027, D-029, D-031, D-032, D-033, D-036).
- **User object:** `{ id, email, name, role: "HOST" | "ADMIN", ban? }`, where `ban` is `{ reason, until: ISO date | null }` and is there only while a ban is in force (`until` null: until an admin lifts it). Never the password hash.
- `POST /api/auth/register` `{ name, email, password, language }` → `201 { email }`, no cookie; sends the verification email; a pending (unconfirmed) sign-up with the same email is left unchanged, with no email, while its link works, and replaced after · `400` · `409` email of a confirmed or disabled account · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/login` `{ email, password }` (`email` holds an email or a username; empty: `errorCodes.email` = `login_required`) → `200 { user }` + session cookie · `400` · `401` · `403 { code: "unverified", message, reason: "unverified" }` (right password, email not confirmed) · `429`
- `POST /api/auth/verify` `{ token }` → `200 {}` · `400` link expired, already used or unknown
- `POST /api/auth/resend-verification` `{ email, language }` → `204` always (also for unknown or confirmed emails), before the email is prepared · `400` · `429` (one per 30 seconds per email, 5 a minute per client address)
- `POST /api/auth/forgot-password` `{ email, language }` → `204` reset link sent · `400` · `404 { code, message, errors: { email }, errorCodes: { email } }` no confirmed account with this email, also for the `ADMIN_EMAIL` account · `429` (one per minute per email, 5 a minute per client address)
- `POST /api/auth/reset-password/check` `{ token }` → `200 {}` · `400` link expired, used or unknown, or account disabled (the link is not used up)
- `POST /api/auth/reset-password` `{ token, password, language }` → `200 {}`, sessions issued before are refused from now on · `400` link expired, used or unknown, or account disabled · `400 { errors: { password } }` password breaks the rules or equals the current one
- `POST /api/auth/logout` → `204`, cookie cleared
- `GET /api/auth/me` → `200 { user }`, with `ban` while one is in force · `401` (also for a session issued before the last password change)
- **Banned users (D-036):** a banned user can log in (`200 { user }` with `ban`), ask `/me` and log out, and nothing else: every route of C-006 and C-013 answers `403 { code: "banned" }`, also to a session issued before the ban, and the ban ends at once when it is lifted or its end is reached. The web app shows only the banned screen while `ban` is set.
- **Language:** `"ro"` or `"en"`, required on the four requests above; the email is written in it (D-029). Missing or anything else: `400` with `errorCodes.language`.
- **Errors:** `{ code, message, errors?: { field: message }, errorCodes?: { field: code } }`. The codes are `ErrorCode` in `packages/shared/src/errors.ts`; the web app shows its own text for them and never `message`, which is English for logs and other callers. `429` also sends `retry-after` (seconds).
- **Cookie:** `pp_session`, see D-032.
- **Evidence:** plan and mocks (DS-018, DS-019) approved in the chat, 2026-12-21; earlier: plan approved in the chat, 2026-12-20
- **Confirmed:** 2026-12-21

## C-008 · Admin HTTP API
- **Status:** superseded-by C-009
- **Date:** 2026-12-20
- **Provider:** `apps/server/src/admin/`. **Consumer:** `apps/web/src/admin/api.ts`, used by `pages/Admin.tsx`. Types: `packages/shared/src/admin.ts`.
- **Interface:** the endpoint below (D-031, D-005). Every route under `/api/admin` needs a session (`401 not_logged_in`) and the role admin, judged by the database (`403 forbidden`).
- `GET /api/admin/users?page=N` → `200 { users, page, pages, total }`, `N` a whole number from 1 (default 1) · `400` for anything else (`errorCodes.page`). Ten users to a page, newest sign-up first. A page past the end answers the last page, and `page` says which one it is.
- **User row:** `{ id, name, email, role: "HOST" | "ADMIN", createdAt, emailConfirmed, isActive, quizCount }`. Never the password hash.
- **Errors:** as in C-007.
- **Evidence:** plan and mock approved in the chat, 2026-12-20 (paging: the user's change)

## C-009 · Admin HTTP API with role changes
- **Status:** superseded-by C-010
- **Date:** 2026-12-20
- **Provider:** `apps/server/src/admin/`. **Consumer:** `apps/web/src/admin/api.ts`, used by `pages/Admin.tsx`. Types: `packages/shared/src/admin.ts`.
- **Interface:** the endpoints below (D-031, D-005). Every route under `/api/admin` needs a session (`401 not_logged_in`) and the role admin, judged by the database (`403 forbidden`), so a role change applies at once, also to a session issued before.
- `GET /api/admin/users?page=N` → `200 { users, page, pages, total }`, `N` a whole number from 1 (default 1) · `400` for anything else (`errorCodes.page`). Ten users to a page, newest sign-up first. A page past the end answers the last page, and `page` says which one it is.
- `PUT /api/admin/users/:id/role` `{ role: "ADMIN" | "HOST" }` → `200 { user }`, the row as it now is (the same role again changes nothing) · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.role` = `role_invalid`) · `409 cannot_change_own_role` · `409 cannot_change_env_admin` (the account of `ADMIN_EMAIL`, D-031) · `409 user_not_confirmed` (making an account an admin before its email is confirmed). A confirmed account that is switched off can be made an admin.
- **User row:** `{ id, name, email, role: "HOST" | "ADMIN", createdAt, emailConfirmed, isActive, quizCount, isEnvAdmin }`. Never the password hash.
- **Errors:** as in C-007; the new codes are in `packages/shared/src/errors.ts`.
- **Evidence:** plan and mock approved in the chat, 2026-12-20

## C-010 · Admin HTTP API with read-only quizzes
- **Status:** superseded-by C-011
- **Date:** 2026-12-21
- **Provider:** `apps/server/src/admin/`. **Consumer:** `apps/web/src/admin/api.ts`, used by `pages/Admin.tsx`. Types: `packages/shared/src/admin.ts`.
- **Interface:** the endpoints below (D-031, D-005). Every route under `/api/admin` needs a session (`401 not_logged_in`) and the role admin, judged by the database (`403 forbidden`), so a role change applies at once, also to a session issued before.
- `GET /api/admin/users?page=N` → `200 { users, page, pages, total }`, `N` a whole number from 1 (default 1) · `400` for anything else (`errorCodes.page`). Ten users to a page, newest sign-up first. A page past the end answers the last page, and `page` says which one it is.
- `PUT /api/admin/users/:id/role` `{ role: "ADMIN" | "HOST" }` → `200 { user }`, the row as it now is (the same role again changes nothing) · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.role` = `role_invalid`) · `409 cannot_change_own_role` · `409 cannot_change_env_admin` (the account of `ADMIN_EMAIL`, D-031) · `409 user_not_confirmed` (making an account an admin before its email is confirmed). A confirmed account that is switched off can be made an admin.
- `GET /api/admin/users/:id/quizzes?page=N` → `200 { user: { id, name, email }, quizzes: [{ id, title, description, createdAt, updatedAt, _count: { questions } }], page, pages, total }`: that user's quizzes, the last changed first, ten to a page, `pages` at least 1 (a user with no quizzes gets an empty list), a page past the end gives the last · `400` (`errorCodes.page`) · `404 user_not_found` (unknown or malformed id).
- `GET /api/admin/quizzes/:id` → `200 { quiz, owner: { id, name } }`, the quiz object of C-006 (every question and answer in order, with `isCorrect`) · `404 quiz_not_found` (unknown or malformed id). Read-only (D-034): there is no admin route to change a quiz, and the host routes of C-006 stay limited to the creator.
- **User row:** `{ id, name, email, role: "HOST" | "ADMIN", createdAt, emailConfirmed, isActive, quizCount, isEnvAdmin }`. Never the password hash.
- **Errors:** as in C-007; the new codes are in `packages/shared/src/errors.ts`.
- **Evidence:** plan and mocks (DS-014, DS-015) approved in the chat, 2026-12-20

## C-011 · Admin HTTP API with quiz deletion
- **Status:** superseded-by C-012
- **Date:** 2026-12-21
- **Provider:** `apps/server/src/admin/`. **Consumer:** `apps/web/src/admin/api.ts`, used by `pages/Admin.tsx`, `pages/AdminUserQuizzes.tsx` and `pages/AdminQuiz.tsx`. Types: `packages/shared/src/admin.ts`.
- **Interface:** the endpoints below (D-031, D-005). Every route under `/api/admin` needs a session (`401 not_logged_in`) and the role admin, judged by the database (`403 forbidden`), so a role change applies at once, also to a session issued before.
- `GET /api/admin/users?page=N` → `200 { users, page, pages, total }`, `N` a whole number from 1 (default 1) · `400` for anything else (`errorCodes.page`). Ten users to a page, newest sign-up first. A page past the end answers the last page, and `page` says which one it is.
- `PUT /api/admin/users/:id/role` `{ role: "ADMIN" | "HOST" }` → `200 { user }`, the row as it now is (the same role again changes nothing) · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.role` = `role_invalid`) · `409 cannot_change_own_role` · `409 cannot_change_env_admin` (the account of `ADMIN_EMAIL`, D-031) · `409 user_not_confirmed` (making an account an admin before its email is confirmed). A confirmed account that is switched off can be made an admin.
- `GET /api/admin/users/:id/quizzes?page=N` → `200 { user: { id, name, email }, quizzes: [{ id, title, description, createdAt, updatedAt, _count: { questions } }], page, pages, total }`: that user's quizzes, the last changed first, ten to a page, `pages` at least 1 (a user with no quizzes gets an empty list), a page past the end gives the last · `400` (`errorCodes.page`) · `404 user_not_found` (unknown or malformed id).
- `GET /api/admin/quizzes/:id` → `200 { quiz, owner: { id, name } }`, the quiz object of C-006 (every question and answer in order, with `isCorrect`) · `404 quiz_not_found` (unknown or malformed id). An admin does not change a quiz (D-034): there is no route for it, and the host routes of C-006 stay limited to the creator.
- `DELETE /api/admin/quizzes/:id` `{ reason }` → `204`, no body: the quiz, its questions and answers are gone for good (D-034). `reason` is free text, trimmed, 1 to 255 characters (`REASON_MAX` in `packages/shared/src/admin.ts`) · `404 quiz_not_found` (unknown or malformed id, or deleted a moment earlier by someone else; nothing is sent then) · `400` (`errorCodes.reason` = `reason_invalid`; the quiz stays). The owner is then emailed, without the answer waiting for it: one message in Romanian first and English second (D-035), with the quiz title and the reason, and no `language` in the request. A failed send is logged and the quiz stays deleted. An admin may delete a quiz of another admin and their own.
- **User row:** `{ id, name, email, role: "HOST" | "ADMIN", createdAt, emailConfirmed, isActive, quizCount, isEnvAdmin }`. Never the password hash.
- **Errors:** as in C-007; the new codes are in `packages/shared/src/errors.ts`.
- **Evidence:** plan and mock (DS-016) approved in the chat, 2026-12-21; earlier routes: plan and mocks (DS-014, DS-015), 2026-12-20

## C-012 · Admin HTTP API with account deletion
- **Status:** superseded-by C-013
- **Date:** 2026-12-21
- **Provider:** `apps/server/src/admin/`. **Consumer:** `apps/web/src/admin/api.ts`, used by `pages/Admin.tsx`, `pages/AdminUserQuizzes.tsx` and `pages/AdminQuiz.tsx`. Types: `packages/shared/src/admin.ts`.
- **Interface:** the endpoints below (D-031, D-005). Every route under `/api/admin` needs a session (`401 not_logged_in`) and the role admin, judged by the database (`403 forbidden`), so a role change applies at once, also to a session issued before.
- `GET /api/admin/users?page=N` → `200 { users, page, pages, total }`, `N` a whole number from 1 (default 1) · `400` for anything else (`errorCodes.page`). Ten users to a page, newest sign-up first. A page past the end answers the last page, and `page` says which one it is.
- `DELETE /api/admin/users/:id` `{ reason }` → `204`, no body: the account and everything it holds are gone for good: its quizzes, questions, answers and email tokens, and its email address, which can register again at once. `reason` as for a quiz: free text, trimmed, 1 to 255 characters · `404 user_not_found` (unknown or malformed id, or deleted a moment earlier by someone else; nothing is sent then) · `400` (`errorCodes.reason` = `reason_invalid`; the account stays) · `409 cannot_delete_self` · `409 cannot_delete_env_admin` (the account of `ADMIN_EMAIL`, which the server would create again, D-031). Any other user can be deleted, also another admin. The user's session stops working at once (the role and the account are read from the database on every request). The user is then emailed, without the answer waiting for it: one message in Romanian first and English second (D-035) with the reason; a failed send is logged and the account stays deleted. The address is held only to send it.
- `PUT /api/admin/users/:id/role` `{ role: "ADMIN" | "HOST" }` → `200 { user }`, the row as it now is (the same role again changes nothing) · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.role` = `role_invalid`) · `409 cannot_change_own_role` · `409 cannot_change_env_admin` (the account of `ADMIN_EMAIL`, D-031) · `409 user_not_confirmed` (making an account an admin before its email is confirmed). A confirmed account that is switched off can be made an admin.
- `GET /api/admin/users/:id/quizzes?page=N` → `200 { user: { id, name, email }, quizzes: [{ id, title, description, createdAt, updatedAt, _count: { questions } }], page, pages, total }`: that user's quizzes, the last changed first, ten to a page, `pages` at least 1 (a user with no quizzes gets an empty list), a page past the end gives the last · `400` (`errorCodes.page`) · `404 user_not_found` (unknown or malformed id).
- `GET /api/admin/quizzes/:id` → `200 { quiz, owner: { id, name } }`, the quiz object of C-006 (every question and answer in order, with `isCorrect`) · `404 quiz_not_found` (unknown or malformed id). An admin does not change a quiz (D-034): there is no route for it, and the host routes of C-006 stay limited to the creator.
- `DELETE /api/admin/quizzes/:id` `{ reason }` → `204`, no body: the quiz, its questions and answers are gone for good (D-034). `reason` is free text, trimmed, 1 to 255 characters (`REASON_MAX` in `packages/shared/src/admin.ts`) · `404 quiz_not_found` (unknown or malformed id, or deleted a moment earlier by someone else; nothing is sent then) · `400` (`errorCodes.reason` = `reason_invalid`; the quiz stays). The owner is then emailed, without the answer waiting for it: one message in Romanian first and English second (D-035), with the quiz title and the reason, and no `language` in the request. A failed send is logged and the quiz stays deleted. An admin may delete a quiz of another admin and their own.
- **User row:** `{ id, name, email, role: "HOST" | "ADMIN", createdAt, emailConfirmed, isActive, quizCount, isEnvAdmin }`. Never the password hash.
- **Errors:** as in C-007; the new codes are in `packages/shared/src/errors.ts`.
- **Evidence:** plan and mock (DS-017) approved in the chat, 2026-12-21; the quiz route: plan and mock (DS-016), 2026-12-21; earlier routes: plan and mocks (DS-014, DS-015), 2026-12-20
- **Confirmed:** 2026-12-21

## C-017 · Admin HTTP API with the review queue
- **Status:** approved
- **Date:** 2026-12-23
- **Provider:** `apps/server/src/admin/`. **Consumer:** `apps/web/src/admin/api.ts`, used by `pages/Admin.tsx`, `pages/AdminUserQuizzes.tsx` and `pages/AdminQuiz.tsx`. Types: `packages/shared/src/admin.ts`.
- **Interface:** the endpoints below (D-031, D-005, D-039). Every route under `/api/admin` needs a session (`401 not_logged_in`) and the role admin, judged by the database (`403 forbidden`), so a role change applies at once, also to a session issued before. A banned admin is refused too: `403 banned` on every route (D-036).
- `GET /api/admin/users?page=N` → `200 { users, page, pages, total }`, `N` a whole number from 1 (default 1) · `400` for anything else (`errorCodes.page`). Ten users to a page, newest sign-up first. A page past the end answers the last page, and `page` says which one it is.
- `DELETE /api/admin/users/:id` `{ reason }` → `204`, no body: the account and everything it holds are gone for good: its quizzes, questions, answers and email tokens, and its email address, which can register again at once. `reason` as for a quiz: free text, trimmed, 1 to 255 characters · `404 user_not_found` (unknown or malformed id, or deleted a moment earlier by someone else; nothing is sent then) · `400` (`errorCodes.reason` = `reason_invalid`; the account stays) · `409 cannot_delete_self` · `409 cannot_delete_env_admin` (the account of `ADMIN_EMAIL`, which the server would create again, D-031). Any other user can be deleted, also another admin. The user's session stops working at once (the role and the account are read from the database on every request). The user is then emailed, without the answer waiting for it: one message in Romanian first and English second (D-035) with the reason; a failed send is logged and the account stays deleted. The address is held only to send it.
- `PUT /api/admin/users/:id/ban` `{ reason, days? }` → `200 { user }`, the row as it now is. `reason`: free text, trimmed, 1 to 255 characters. `days`: 1, 7 or 30, from now; absent or `null` means until an admin lifts it (`BAN_DAYS` in `packages/shared/src/auth.ts`). A ban that is already there is replaced. The user is not emailed. Quizzes and the account stay · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.reason` = `reason_invalid`, `errorCodes.days` = `days_invalid`; nothing changes) · `409 cannot_ban_self` · `409 cannot_ban_env_admin` (the account of `ADMIN_EMAIL`, D-031). Any other user can be banned, also another admin.
- `DELETE /api/admin/users/:id/ban` → `200 { user }`, the row without a ban (lifting a ban that is not there changes nothing) · `404 user_not_found`. A ban with an end stops by itself when it is reached; nothing has to be run.
- `GET /api/admin/words` → `200 { words: [{ id, word }] }`, every forbidden word sorted A to Z, no paging (D-037).
- `POST /api/admin/words` `{ word }` → `201 { word: { id, word } }`. The word is trimmed, lowercased and stripped of diacritics, then must be one run of letters or digits of 2 to 40 characters (`normalizeWord`, `isValidWord`, `WORD_MIN`, `WORD_MAX` in `packages/shared/src/words.ts`) · `400` (`errorCodes.word` = `word_invalid`; nothing is stored) · `409 word_exists` (the same word in any spelling; two admins adding it together cannot both succeed). Once the word is stored, the server answers `201` and, in the background, checks the quizzes in `APPROVED` against that word and holds the ones that contain it as `PENDING_REVIEW` (D-040); the answer does not wait for it.
- `DELETE /api/admin/words/:id` → `204` · `404 word_not_found` (unknown or malformed id, or removed a moment earlier by someone else).
- `PUT /api/admin/users/:id/role` `{ role: "ADMIN" | "HOST" }` → `200 { user }`, the row as it now is (the same role again changes nothing) · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.role` = `role_invalid`) · `409 cannot_change_own_role` · `409 cannot_change_env_admin` (the account of `ADMIN_EMAIL`, D-031) · `409 user_not_confirmed` (making an account an admin before its email is confirmed). A confirmed account that is switched off can be made an admin.
- `GET /api/admin/users/:id/quizzes?page=N` → `200 { user: { id, name, email }, quizzes: [{ id, title, description, createdAt, updatedAt, _count: { questions } }], page, pages, total }`: that user's quizzes, the last changed first, ten to a page, `pages` at least 1 (a user with no quizzes gets an empty list), a page past the end gives the last · `400` (`errorCodes.page`) · `404 user_not_found` (unknown or malformed id).
- `GET /api/admin/quizzes/:id` → `200 { quiz, owner: { id, name }, words }`, the quiz object of C-018 (with `review` and `reviewReason`); `words` are the listed words found in the quiz now, computed on the request, as in the queue (every question and answer in order, with `isCorrect`) · `404 quiz_not_found` (unknown or malformed id). An admin does not change a quiz (D-034): there is no route for it, and the host routes of C-006 stay limited to the creator.
- `DELETE /api/admin/quizzes/:id` `{ reason }` → `204`, no body: the quiz, its questions and answers are gone for good (D-034). `reason` is free text, trimmed, 1 to 255 characters (`REASON_MAX` in `packages/shared/src/admin.ts`) · `404 quiz_not_found` (unknown or malformed id, or deleted a moment earlier by someone else; nothing is sent then) · `400` (`errorCodes.reason` = `reason_invalid`; the quiz stays). The owner is then emailed, without the answer waiting for it: one message in Romanian first and English second (D-035), with the quiz title and the reason, and no `language` in the request. A failed send is logged and the quiz stays deleted. An admin may delete a quiz of another admin and their own.
- `GET /api/admin/review?page=N` → `200 { quizzes: [{ id, title, description, updatedAt, questionCount, owner: { id, name }, words }], page, pages, total }`: the quizzes in `PENDING_REVIEW`, oldest `updatedAt` first, ten to a page, `pages` at least 1, a page past the end gives the last · `400` (`errorCodes.page`). `words` are the listed words found in the quiz now, computed on the request (not stored), as in C-018. `total` counts all waiting quizzes (the page shows it, D-039).
- `PUT /api/admin/quizzes/:id/review` `{ decision: "APPROVED" | "REJECTED", reason? }` → `200 { quiz }` (the quiz object of C-018). Only a quiz in `PENDING_REVIEW` can be decided on: `409 quiz_not_pending` otherwise (another admin decided first, or it was never flagged). `REJECTED` needs `reason`, free text, trimmed, 1 to 255 characters, stored as `reviewReason`: `400` (`errorCodes.reason` = `reason_invalid`; nothing changes). `APPROVED` ignores any reason and clears `reviewReason`. · `400` (`errorCodes.decision` = `decision_invalid`) · `404 quiz_not_found`. Any admin may decide on any quiz, also their own. No email.
- **User row:** `{ id, name, email, role: "HOST" | "ADMIN", createdAt, emailConfirmed, isActive, quizCount, isEnvAdmin, ban }`, where `ban` is `{ reason, until: ISO date | null } | null`: the ban in force, `null` for none or one that has ended. Never the password hash.
- **Errors:** as in C-007; the new codes are in `packages/shared/src/errors.ts`.
- **Evidence:** the review queue: plan and mocks (DS-023, DS-024) approved in the chat, 2026-12-23; replaces C-015, whose other routes are copied unchanged; plan and mock (DS-020) approved in the chat, 2026-12-21; bans: plan and mock (DS-018), 2026-12-21; account deletion: plan and mock (DS-017), 2026-12-21; the quiz route: plan and mock (DS-016), 2026-12-21; earlier routes: plan and mocks (DS-014, DS-015), 2026-12-20
- **Confirmed:** 2026-12-23

## C-018 · Quiz HTTP API with review decisions
- **Status:** approved
- **Date:** 2026-12-23
- **Provider:** `apps/server/src/quizzes/`. **Consumer:** `apps/web/src/quizzes/api.ts`, used by `pages/Dashboard.tsx` and `pages/QuizEditor.tsx`.
- **Interface:** the endpoints below (D-023, D-030, D-038, D-039). Types and limits: `packages/shared/src/quiz.ts`.
- All need a session (`401`), and work only on the signed-in user's own quizzes. Someone else's, unknown or malformed id: `404 { code: "quiz_not_found", message }`.
- `GET /api/quizzes` → `200 { quizzes: [{ id, title, description, review, createdAt, updatedAt, _count: { questions } }] }`, the last changed first
- `POST /api/quizzes` `{ title?, description? }` → `201 { quiz, flaggedWords }` · `400`
- `GET /api/quizzes/:id` → `200 { quiz }` · `404`
- `PUT /api/quizzes/:id` `{ title?, description?, questions: [{ text?, timeLimitSec?, points?, options?: [{ text?, isCorrect? }] }] }` → `200 { quiz, flaggedWords }` · `400` · `404`. Replaces the whole quiz in one transaction: what is left out takes its default, and questions and options get new ids.
- `DELETE /api/quizzes/:id` → `204` · `404`
- **Review (D-038):** every save (`POST`, `PUT`) checks the whole quiz (title, description, questions, answers) against the forbidden-word list (`findForbidden`, `quizTexts` in `packages/shared/src/words.ts`) in the same transaction. `review` is `"APPROVED"`, `"PENDING_REVIEW"` or `"REJECTED"`. A match sets `PENDING_REVIEW`, also on a quiz that was approved; no match sets `APPROVED`; a quiz that is `REJECTED`, or `PENDING_REVIEW` with a `reviewReason` (rejected before, then re-requested), keeps its state whatever the text says (D-039), and `flaggedWords` is still computed. `flaggedWords` is the list of listed words found on that save, normalized, each once (an empty list when none); it is not stored. A quiz is saved either way.
- `POST /api/quizzes/:id/review-request` → `200 { quiz, flaggedWords }`: the host asks for another review of a `REJECTED` quiz, with no change needed. The quiz becomes `PENDING_REVIEW` and `reviewReason` stays · `404 quiz_not_found` · `409 quiz_not_rejected` (the quiz is in another state).
- **Quiz object:** `{ id, title, description, review, reviewReason, createdAt, updatedAt, questions: [{ id, position, text, timeLimitSec, points, options: [{ id, position, text, isCorrect }] }] }`. `position` counts from 0 in the order sent.
- **Defaults and limits:** texts are trimmed and may be empty (`title` and `text` default to `""`, `description` to `null`). Title 100 characters, description 500, question 300, option 200. At most 100 questions, 4 options each, one marked correct. `timeLimitSec` 5 to 120, default 20; `points` 1 to 10000, default 1000.
- **Errors:** as in C-005; a field is named by its path, such as `questions.0.options.1.text`.
- **Evidence:** plan and mocks (DS-024, DS-025, DS-026) approved in the chat, 2026-12-23; replaces C-016. `reviewReason` is the admin's reason while `REJECTED`, and stays while the quiz waits again after a re-request; an approval clears it; otherwise `null`. Admin reads (C-017) return the quiz object too.
- **Confirmed:** 2026-12-23

## C-019 · Admin stats API
- **Status:** approved
- **Date:** 2026-12-23
- **Provider:** `apps/server/src/admin/`. **Consumer:** `apps/web/src/admin/api.ts`, used by `pages/AdminDashboard.tsx`. Types: `packages/shared/src/admin.ts`.
- **Interface:** `GET /api/admin/stats` → `200 { pendingReviews, newUsers: { total, perDay, until } }` (D-041). Needs a session (`401 not_logged_in`), the role admin judged by the database (`403 forbidden`) and no ban (`403 banned`), like the other routes under `/api/admin` (C-017).
- `pendingReviews`: the number of quizzes in `PENDING_REVIEW`, the same as `total` of `GET /api/admin/review`.
- `newUsers.perDay`: seven whole numbers, oldest first: the accounts created in each of the last 7 periods of 24 hours, the last period ending at `until`. `total` is their sum. Every account counts, whatever its role or whether its email is confirmed. `until` is the server's time of the request, ISO 8601; the page labels the periods by their end date in the browser's time zone and the last one Today.
- There is no live-session figure yet: the page shows a placeholder until games exist (D-041).
- **Errors:** as in C-007.
- **Evidence:** plan and mock (DS-027) approved in the chat, 2026-12-23
- **Confirmed:** 2026-12-23


## Consumed

None yet.

## External

None yet.

## C-013 · Admin HTTP API with bans
- **Status:** superseded-by C-015
- **Date:** 2026-12-21
- **Provider:** `apps/server/src/admin/`. **Consumer:** `apps/web/src/admin/api.ts`, used by `pages/Admin.tsx`, `pages/AdminUserQuizzes.tsx` and `pages/AdminQuiz.tsx`. Types: `packages/shared/src/admin.ts`.
- **Interface:** the endpoints below (D-031, D-005). Every route under `/api/admin` needs a session (`401 not_logged_in`) and the role admin, judged by the database (`403 forbidden`), so a role change applies at once, also to a session issued before. A banned admin is refused too: `403 banned` on every route (D-036).
- `GET /api/admin/users?page=N` → `200 { users, page, pages, total }`, `N` a whole number from 1 (default 1) · `400` for anything else (`errorCodes.page`). Ten users to a page, newest sign-up first. A page past the end answers the last page, and `page` says which one it is.
- `DELETE /api/admin/users/:id` `{ reason }` → `204`, no body: the account and everything it holds are gone for good: its quizzes, questions, answers and email tokens, and its email address, which can register again at once. `reason` as for a quiz: free text, trimmed, 1 to 255 characters · `404 user_not_found` (unknown or malformed id, or deleted a moment earlier by someone else; nothing is sent then) · `400` (`errorCodes.reason` = `reason_invalid`; the account stays) · `409 cannot_delete_self` · `409 cannot_delete_env_admin` (the account of `ADMIN_EMAIL`, which the server would create again, D-031). Any other user can be deleted, also another admin. The user's session stops working at once (the role and the account are read from the database on every request). The user is then emailed, without the answer waiting for it: one message in Romanian first and English second (D-035) with the reason; a failed send is logged and the account stays deleted. The address is held only to send it.
- `PUT /api/admin/users/:id/ban` `{ reason, days? }` → `200 { user }`, the row as it now is. `reason`: free text, trimmed, 1 to 255 characters. `days`: 1, 7 or 30, from now; absent or `null` means until an admin lifts it (`BAN_DAYS` in `packages/shared/src/auth.ts`). A ban that is already there is replaced. The user is not emailed. Quizzes and the account stay · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.reason` = `reason_invalid`, `errorCodes.days` = `days_invalid`; nothing changes) · `409 cannot_ban_self` · `409 cannot_ban_env_admin` (the account of `ADMIN_EMAIL`, D-031). Any other user can be banned, also another admin.
- `DELETE /api/admin/users/:id/ban` → `200 { user }`, the row without a ban (lifting a ban that is not there changes nothing) · `404 user_not_found`. A ban with an end stops by itself when it is reached; nothing has to be run.
- `PUT /api/admin/users/:id/role` `{ role: "ADMIN" | "HOST" }` → `200 { user }`, the row as it now is (the same role again changes nothing) · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.role` = `role_invalid`) · `409 cannot_change_own_role` · `409 cannot_change_env_admin` (the account of `ADMIN_EMAIL`, D-031) · `409 user_not_confirmed` (making an account an admin before its email is confirmed). A confirmed account that is switched off can be made an admin.
- `GET /api/admin/users/:id/quizzes?page=N` → `200 { user: { id, name, email }, quizzes: [{ id, title, description, createdAt, updatedAt, _count: { questions } }], page, pages, total }`: that user's quizzes, the last changed first, ten to a page, `pages` at least 1 (a user with no quizzes gets an empty list), a page past the end gives the last · `400` (`errorCodes.page`) · `404 user_not_found` (unknown or malformed id).
- `GET /api/admin/quizzes/:id` → `200 { quiz, owner: { id, name } }`, the quiz object of C-006 (every question and answer in order, with `isCorrect`) · `404 quiz_not_found` (unknown or malformed id). An admin does not change a quiz (D-034): there is no route for it, and the host routes of C-006 stay limited to the creator.
- `DELETE /api/admin/quizzes/:id` `{ reason }` → `204`, no body: the quiz, its questions and answers are gone for good (D-034). `reason` is free text, trimmed, 1 to 255 characters (`REASON_MAX` in `packages/shared/src/admin.ts`) · `404 quiz_not_found` (unknown or malformed id, or deleted a moment earlier by someone else; nothing is sent then) · `400` (`errorCodes.reason` = `reason_invalid`; the quiz stays). The owner is then emailed, without the answer waiting for it: one message in Romanian first and English second (D-035), with the quiz title and the reason, and no `language` in the request. A failed send is logged and the quiz stays deleted. An admin may delete a quiz of another admin and their own.
- **User row:** `{ id, name, email, role: "HOST" | "ADMIN", createdAt, emailConfirmed, isActive, quizCount, isEnvAdmin, ban }`, where `ban` is `{ reason, until: ISO date | null } | null`: the ban in force, `null` for none or one that has ended. Never the password hash.
- **Errors:** as in C-007; the new codes are in `packages/shared/src/errors.ts`.
- **Evidence:** plan and mock (DS-018) approved in the chat, 2026-12-21; account deletion: plan and mock (DS-017), 2026-12-21; the quiz route: plan and mock (DS-016), 2026-12-21; earlier routes: plan and mocks (DS-014, DS-015), 2026-12-20
- **Confirmed:** 2026-12-21

## C-015 · Admin HTTP API with forbidden words
- **Status:** superseded-by C-017
- **Date:** 2026-12-21
- **Provider:** `apps/server/src/admin/`. **Consumer:** `apps/web/src/admin/api.ts`, used by `pages/Admin.tsx`, `pages/AdminUserQuizzes.tsx` and `pages/AdminQuiz.tsx`. Types: `packages/shared/src/admin.ts`.
- **Interface:** the endpoints below (D-031, D-005). Every route under `/api/admin` needs a session (`401 not_logged_in`) and the role admin, judged by the database (`403 forbidden`), so a role change applies at once, also to a session issued before. A banned admin is refused too: `403 banned` on every route (D-036).
- `GET /api/admin/users?page=N` → `200 { users, page, pages, total }`, `N` a whole number from 1 (default 1) · `400` for anything else (`errorCodes.page`). Ten users to a page, newest sign-up first. A page past the end answers the last page, and `page` says which one it is.
- `DELETE /api/admin/users/:id` `{ reason }` → `204`, no body: the account and everything it holds are gone for good: its quizzes, questions, answers and email tokens, and its email address, which can register again at once. `reason` as for a quiz: free text, trimmed, 1 to 255 characters · `404 user_not_found` (unknown or malformed id, or deleted a moment earlier by someone else; nothing is sent then) · `400` (`errorCodes.reason` = `reason_invalid`; the account stays) · `409 cannot_delete_self` · `409 cannot_delete_env_admin` (the account of `ADMIN_EMAIL`, which the server would create again, D-031). Any other user can be deleted, also another admin. The user's session stops working at once (the role and the account are read from the database on every request). The user is then emailed, without the answer waiting for it: one message in Romanian first and English second (D-035) with the reason; a failed send is logged and the account stays deleted. The address is held only to send it.
- `PUT /api/admin/users/:id/ban` `{ reason, days? }` → `200 { user }`, the row as it now is. `reason`: free text, trimmed, 1 to 255 characters. `days`: 1, 7 or 30, from now; absent or `null` means until an admin lifts it (`BAN_DAYS` in `packages/shared/src/auth.ts`). A ban that is already there is replaced. The user is not emailed. Quizzes and the account stay · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.reason` = `reason_invalid`, `errorCodes.days` = `days_invalid`; nothing changes) · `409 cannot_ban_self` · `409 cannot_ban_env_admin` (the account of `ADMIN_EMAIL`, D-031). Any other user can be banned, also another admin.
- `DELETE /api/admin/users/:id/ban` → `200 { user }`, the row without a ban (lifting a ban that is not there changes nothing) · `404 user_not_found`. A ban with an end stops by itself when it is reached; nothing has to be run.
- `GET /api/admin/words` → `200 { words: [{ id, word }] }`, every forbidden word sorted A to Z, no paging (D-037).
- `POST /api/admin/words` `{ word }` → `201 { word: { id, word } }`. The word is trimmed, lowercased and stripped of diacritics, then must be one run of letters or digits of 2 to 40 characters (`normalizeWord`, `isValidWord`, `WORD_MIN`, `WORD_MAX` in `packages/shared/src/words.ts`) · `400` (`errorCodes.word` = `word_invalid`; nothing is stored) · `409 word_exists` (the same word in any spelling; two admins adding it together cannot both succeed).
- `DELETE /api/admin/words/:id` → `204` · `404 word_not_found` (unknown or malformed id, or removed a moment earlier by someone else).
- `PUT /api/admin/users/:id/role` `{ role: "ADMIN" | "HOST" }` → `200 { user }`, the row as it now is (the same role again changes nothing) · `404 user_not_found` (unknown or malformed id) · `400` (`errorCodes.role` = `role_invalid`) · `409 cannot_change_own_role` · `409 cannot_change_env_admin` (the account of `ADMIN_EMAIL`, D-031) · `409 user_not_confirmed` (making an account an admin before its email is confirmed). A confirmed account that is switched off can be made an admin.
- `GET /api/admin/users/:id/quizzes?page=N` → `200 { user: { id, name, email }, quizzes: [{ id, title, description, createdAt, updatedAt, _count: { questions } }], page, pages, total }`: that user's quizzes, the last changed first, ten to a page, `pages` at least 1 (a user with no quizzes gets an empty list), a page past the end gives the last · `400` (`errorCodes.page`) · `404 user_not_found` (unknown or malformed id).
- `GET /api/admin/quizzes/:id` → `200 { quiz, owner: { id, name } }`, the quiz object of C-006 (every question and answer in order, with `isCorrect`) · `404 quiz_not_found` (unknown or malformed id). An admin does not change a quiz (D-034): there is no route for it, and the host routes of C-006 stay limited to the creator.
- `DELETE /api/admin/quizzes/:id` `{ reason }` → `204`, no body: the quiz, its questions and answers are gone for good (D-034). `reason` is free text, trimmed, 1 to 255 characters (`REASON_MAX` in `packages/shared/src/admin.ts`) · `404 quiz_not_found` (unknown or malformed id, or deleted a moment earlier by someone else; nothing is sent then) · `400` (`errorCodes.reason` = `reason_invalid`; the quiz stays). The owner is then emailed, without the answer waiting for it: one message in Romanian first and English second (D-035), with the quiz title and the reason, and no `language` in the request. A failed send is logged and the quiz stays deleted. An admin may delete a quiz of another admin and their own.
- **User row:** `{ id, name, email, role: "HOST" | "ADMIN", createdAt, emailConfirmed, isActive, quizCount, isEnvAdmin, ban }`, where `ban` is `{ reason, until: ISO date | null } | null`: the ban in force, `null` for none or one that has ended. Never the password hash.
- **Errors:** as in C-007; the new codes are in `packages/shared/src/errors.ts`.
- **Evidence:** plan and mock (DS-020) approved in the chat, 2026-12-21; bans: plan and mock (DS-018), 2026-12-21; account deletion: plan and mock (DS-017), 2026-12-21; the quiz route: plan and mock (DS-016), 2026-12-21; earlier routes: plan and mocks (DS-014, DS-015), 2026-12-20
- **Confirmed:** 2026-12-21

## Consumed

None yet.

## External

None yet.
