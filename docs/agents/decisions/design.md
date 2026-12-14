# Decisions: design

## D-022 · Visual style: dark-first, minimal, amber accent, left drawer navigation
- **Status:** approved
- **Date:** 2026-12-08
- **Rule:** The UI uses the tokens in `docs/design/DESIGN.md` (source `apps/web/src/styles/tokens.css`): layered surfaces, hairline borders, tight type, one amber accent, a dark and a light theme with their own values. The main navigation is a left drawer, hidden by default and opened by a button in the top bar. Only signed-in users have it: a visitor who is not logged in gets no drawer and no menu button, and logs in or creates an account from the top bar, on small screens too. The landing page is variant B, "two doors" (DS-002).
- **Why:** The user liked the dark, minimal look of linear.app (style only, not a copy), the black and orange contrast in dark mode, and asked for more colour in light mode (warm cream and amber tints).
- **Rejected:** landing variants A (join first) and C (show the product); a plain white light theme
- **Evidence:** user messages in the chat, 2026-12-08 ("option b is definetly the winner", "apply that style to our structure"); mocks in `docs/design/mocks/`
- **Source:** user · confidence high
- **Confirmed:** 2026-12-14
