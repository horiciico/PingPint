# AGENTS.md — PingPint

<!-- graffino-agentic:begin v1 -->
## How we work here

**Before any work:** `git fetch --all --prune`, then `git pull --ff-only`. Stop on a
non-fast-forward or on uncommitted changes you did not make.

**Always load** (indexes; open the entry, or its topic file, before you rely on it):
`docs/agents/DECISIONS.md`, `docs/agents/PATTERNS.md`,
`docs/agents/CONTRACTS.md`, `docs/agents/OPEN-QUESTIONS.md`, `CONTEXT.md`.

**Load on demand:**

| When | Load |
|---|---|
| You rely on an entry | the entry, or its topic file under `docs/agents/<kind>/` |
| Structural work | `docs/agents/ARCHITECTURE.md` |
| Old code or a past decision needs explaining | `docs/agents/DECISIONS-SUPERSEDED.md`, `PATTERNS-SUPERSEDED.md` (never obeyed) |
| Planning or building any feature | `docs/REQUIREMENTS.md` |
| UI work | `docs/design/DESIGN.md`, `docs/design/registry.yaml` |

**Flow:** a change to more than a few lines, or one with a design choice, starts with
`/plan`. The approved plan runs with `/build`. Small fixes go straight to build, with
tests first where tests exist.

### The gate
Ask yourself: **does this change something already approved?**
- **Do, then report:** add a `candidate` pattern; add or answer an open question
  (only with an answer the user gave); write a `Proposed answer` the evidence
  supports (the question stays `investigating` until the user confirms it); fix a
  typo, link or moved path; code that follows the approved entries.
- **Propose and wait:** change, supersede or delete an `approved` pattern or
  decision; promote `candidate → approved`; add a decision; code that contradicts an
  entry. Use this shape, then stop:

```text
PROPOSAL: <add-decision | change | supersede | promote | delete>
- Existing: <ID and what it says, or "none">
- Proposed: <the new rule>
- Why now: <what changed>
- Impact: <files that follow the old rule>
- If approved: <old ID> → superseded-by <new ID> (kept, not deleted)
```
Before you propose, check `docs/agents/REJECTED.md`: never re-propose a rejected item
without new evidence. A rejected proposal is added there with the reason.

### Hard rules
- Build only from `approved` entries. Unanswered means out of scope: record a Q-,
  never invent a value, a requirement or a behaviour.
- Add nothing nobody asked for. Note it as a suggestion instead.
- Build the smallest change that meets the approved criteria, reusing existing code.
  A new abstraction, dependency, configuration option, extension point or broad
  refactor needs a concrete reason today. Never at the cost of tests or error handling.
- Tests first where the repo has tests. Never change what an existing test asserts
  to make code pass; an assertion you think is wrong goes to the user.
- Never write a secret, token, password or personal data into a file, commit or log.
- Never push, tag, release, or deploy without the user's go for that action.
- When you cite past work, label the intent: **replicate** (only for an `approved`
  pattern) or **for awareness only**. History is not a template.
- The code wins over any document. When they disagree, say so and fix the document.
- Report honestly: a failed check is reported with its output; a skipped step is
  named with its reason.

### Ledger rules
- IDs are one sequence per kind in this repo: `D-`, `PATTERN-`, `C-`, `Q-`. Never renumber.
- A provided contract (C-) lives here only; consumers link to it. Changing one is a
  PROPOSAL, and the plan names the consumer files too.
- Superseded entries stay (`status: superseded-by <ID>`) so old code stays explainable.
  Their index lines live in `DECISIONS-SUPERSEDED.md` / `PATTERNS-SUPERSEDED.md`, not
  in the always-loaded indexes; the lint (`--fix`) moves them.
- After any ledger change: `python3 docs/agents/tools/ledger-lint.py --fix` (next free
  ID: `--next D`). It must pass.
- **Confirmed:** when the user confirms an entry in a plan, set `- **Confirmed:** <date>`
  on it. Any edit to an entry removes its Confirmed line.
- A new reusable practice becomes a `candidate` pattern in the same session.
- A settled constraint becomes a decision PROPOSAL in the same session.
<!-- graffino-agentic:end -->

## 1. What this repo is
PingPint is a web platform for live quiz games in bars and at other events, similar to Kahoot.
Bar owners are the main audience; anyone may use it.
It is a faculty project that may become a product.
Its aims: fair speed scoring on bad Wi-Fi (D-002) and features Kahoot charges for (Q-002).

## 2. Stack and commands
TypeScript everywhere: React + Vite + React Router frontend, Node.js backend with Fastify and Socket.IO, PostgreSQL with Prisma, Vitest, Playwright, ESLint (D-001, D-012 to D-015, D-021, D-024, D-025). npm workspaces on Node 24; all code runs in Docker (D-019, D-020).

```bash
cp .env.example .env                                  # first time only
docker compose up --build                             # dev: db, server :3000, web :5173, emails in Mailpit :8025
docker compose run --rm server npm test -w @pingpint/server -w @pingpint/shared               # server and shared tests (Compose starts the db)
docker compose run --rm web npm test -w @pingpint/web                  # web tests (page routes)
docker compose -f docker-compose.prod.yml up --build  # production images: site :8080 (API under /api)
docker compose -f docker-compose.ci.yml run --build --rm quality  # lint, type check, 100% coverage
docker compose -p pingpint-e2e -f docker-compose.prod.yml -f docker-compose.e2e.yml run --build --rm e2e  # browser tests; needs the variables of E2E_ENV (scripts/test-runner.mjs) exported, `npm test` sets them
# screenshot: Playwright (D-024); no screenshot script yet
npm test                                              # all checks with a status table; npm run test:open for Playwright's window
python3 -X utf8 docs/agents/tools/ledger-lint.py   # check the ledger; add --fix to rebuild indexes
```
On Windows, keep `-X utf8` on the lint command.

## 3. Layout
- `apps/web`, `apps/server`, `packages/shared`: the code (D-014).
- `docker-compose.yml`, `docker-compose.prod.yml`: development and production-image stacks.
- `docs/REQUIREMENTS.md`: the project requirements.
- `docs/agents/`: knowledge ledger, architecture and lint tool.
- `docs/design/`: design rules, screen registry, mocks and screenshots.
- `.claude/`: the plan and build skills, planner and builder agents.

## 4. Rules for this repo
- The project follows `docs/REQUIREMENTS.md` (in Romanian). Every plan names the requirements it covers.
- `docs/AI-LOG.md` is the user's log of AI prompts. It is completed by the user, or by the agent under the user's careful instructions and consent. Do not modify this file without explicit user approval.  
- **i18n is part of all frontend work (D-029).** A change that adds, edits or removes text the user sees or hears (labels, errors, placeholders, `aria-label`, `alt`) updates `apps/web/src/i18n/en.ts` and `ro.ts` in the same change. No text is written directly in a component. A new server error gets an `ErrorCode` (C-004) with its text in both files. Every `/plan` with frontend work lists the i18n changes, or says there are none.

## 5. Release
Production runs the same Docker setup (D-019) on one Azure VM (D-026). Every push to master that passes CI is deployed by `.github/workflows/deploy.yml`; setup and secrets are in `deploy/README.md`. The monthly budget is open (Q-012). Nothing is pushed or merged without the user's go.

## 6. Definition of done
- The quality gate passes: `docker compose -f docker-compose.ci.yml run --build --rm quality`.
- The browser tests pass (command in section 2); they build the production images.
- Screenshots of every changed screen, light and dark, compared with DESIGN.md (headless Chrome or Playwright on the running app).
- Frontend work: the new or changed text is in both `en.ts` and `ro.ts`, and the changed screens are checked in Romanian too (D-029).
- New practices recorded as candidate patterns; open points recorded as Q- entries.
- The whole project is done only when the Definition of Done in `docs/REQUIREMENTS.md` is met.
