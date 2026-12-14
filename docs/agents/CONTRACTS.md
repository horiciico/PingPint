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
- C-005 · Auth HTTP API with the language of the emails · provided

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
- **Confirmed:** 2026-12-14

## C-005 · Auth HTTP API with the language of the emails
- **Status:** approved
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
- **Confirmed:** 2026-12-14

## Consumed

None yet.

## External

None yet.
