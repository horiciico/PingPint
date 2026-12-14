# Patterns: web

## PATTERN-002 · Screens keep error codes and translate when they render
- **Status:** candidate
- **Date:** 2026-12-14
- **How:** State holds an `ErrorCode`, never a finished sentence. The text comes from `useI18n().t` at render time. A new text is added to `en.ts` first; `ro.ts` then fails the type check until it has it too.
- **Example:** `AuthForm.tsx` (`failure`, `errors`); `api.ts` (`ApiError.code`).
- **Why:** An error already on screen changes language with the toggle, and a missing translation cannot ship.
- **Evidence:** `apps/web/src/auth/AuthForm.tsx`, `apps/web/src/i18n/`
- **Source:** agent · confidence medium
