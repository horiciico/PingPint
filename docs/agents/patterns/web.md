# Patterns: web

## PATTERN-002 · Screens keep error codes and translate when they render
- **Status:** candidate
- **Date:** 2026-12-14
- **How:** State holds an `ErrorCode`, never a finished sentence. The text comes from `useI18n().t` at render time. A new text is added to `en.ts` first; `ro.ts` then fails the type check until it has it too.
- **Example:** `AuthForm.tsx` (`failure`, `errors`); `api.ts` (`ApiError.code`).
- **Why:** An error already on screen changes language with the toggle, and a missing translation cannot ship.
- **Evidence:** `apps/web/src/auth/AuthForm.tsx`, `apps/web/src/i18n/`
- **Source:** agent · confidence medium
- **Confirmed:** 2026-12-20


## PATTERN-004 · A page with unsaved changes tells the layout, and the router asks before leaving
- **Status:** candidate
- **Date:** 2026-12-15
- **How:** The page calls `useUnsaved(dirty)`, which sets a flag the layout owns. A router `useBlocker(() => flag.current)` shows a `ConfirmDialog` when the user navigates away, and the browser's own question covers a reload. The layout asks the same before logging out, since that leaves the page too.
- **Example:** `Editing` in `apps/web/src/pages/QuizEditor.tsx`, `apps/web/src/unsaved.ts`, `logOut` in `Layout.tsx`.
- **Why:** One flag serves every way out, and a page cannot be left by accident with work in it.
- **Evidence:** `apps/web/src/pages/QuizEditor.test.tsx` ("leaving with unsaved changes")
- **Source:** agent · confidence medium
