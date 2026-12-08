# Contracts — PingPint

<!-- graffino-agentic:begin v1 -->
> Promises across a boundary. **Provided:** this repo owns the contract; the text
> lives here only. **Consumed:** a link to the provider's entry plus the fields this
> repo relies on. **External:** what we rely on from a third-party service.
> Changing a provided contract is a PROPOSAL (AGENTS.md → The gate) and the plan
> lists the consumers' files too. Status: `approved` · `proposed` · `superseded-by`.
<!-- graffino-agentic:end -->

## Index
- C-001 · Auth HTTP API · provided

---

## Provided

## C-001 · Auth HTTP API
- **Status:** approved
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

## Consumed

None yet.

## External

None yet.
