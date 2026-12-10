# Patterns: server

## PATTERN-001 · Outside services are passed into buildApp
- **Status:** candidate
- **Date:** 2026-12-10
- **How:** A service that reaches outside the process (the mailer, and later others) is a function passed into `buildApp`. `buildApp` has a safe default that fails loudly when used (`noMailer`); `index.ts` builds the real one from the environment. Tests pass a fake that records the calls.
- **Example:** `buildApp({ mailer: async (mail) => void mails.push(mail) })` in `auth.test.ts`; `buildApp({ mailer: smtpMailer(process.env) })` in `index.ts`.
- **Why:** Tests need no SMTP server and can read what would have been sent; a missing setup fails at the edge, not deep inside a route.
- **Evidence:** `apps/server/src/app.ts` (`mailer`, like `jwtSecret`), `apps/server/src/auth/mail.ts`, `apps/server/src/auth/auth.test.ts`
- **Source:** agent · confidence medium
