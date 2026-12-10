# Open questions: technology

## Q-012 · Where is PingPint hosted, and what is the monthly budget?
- **Status:** investigating
- **Blocks:** deployment
- **Who answers:** the user
- **Proposed answer:** Azure, one Ubuntu VM with a static IP, domain pingpint.duckdns.org (D-026). The monthly budget is still unanswered.

## Q-013 · Which personal data and age rules apply?
- **Status:** deferred
- **Blocks:** accounts, data storage
- **Who answers:** the user
- **Confirmed:** 2026-12-10

## Q-014 · TypeScript or JavaScript, which server and real-time libraries, test tools and folder layout?
- **Status:** answered 2026-12-06
- **Blocks:** the first code
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md` requires WebSocket with a fallback. Language, libraries, test tools and layout are open.
- **Answer:** TypeScript on frontend and backend; Fastify, Socket.IO, Vitest, a workspace with apps/web, apps/server, packages/shared; game state in memory, saved to PostgreSQL (D-012 to D-015).

## Q-015 · How do we screenshot the app?
- **Status:** answered 2026-12-06
- **Blocks:** design checks in the definition of done
- **Who answers:** the user
- **Answer:** Cypress (D-016). The user wants Cypress set up only when there is something to test; the exact command is written into AGENTS.md then.
