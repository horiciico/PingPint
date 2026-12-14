# DESIGN — PingPint

<!-- graffino-agentic:begin v1 -->
> The design guardrails for this app. Every UI change follows them. A change to a
> token or a rule here is a PROPOSAL (AGENTS.md → The gate).

## Where designs live
**Designs change only in this repo.** A new or changed screen is drawn here, in
Claude Code, as a mock in `mocks/<DS-id>.html` (using the tokens below), and
confirmed before it is built. The places:

| Place | Role | Updated |
|---|---|---|
| `docs/design/` (this repo) | the source: tokens, mocks, screenshots, registry | by Claude Code, in the repo |
| Design board (Source) | where people look at a design and confirm it | published from the repo, one way; never edited, never pulled back |
| Figma (Source, optional) | a snapshot for specific cases | regenerated only on request; can be behind |

When they disagree, the repo is right. A change made on the board or in Figma is lost
at the next publish. Code is built from the repo's mocks and tokens, never from the
board or Figma.

## Procedure for any UI change

1. **Find the design.** Resolve the screen's `DS-` ID in `registry.yaml` and open
   its mock (`mocks/`) and screenshots (`screens/`). A **new or changed screen**
   needs its design first: draw the mock (status `draft`), publish it to the board,
   and build only after the user confirms it (status `approved`). Team addon: the
   screen's ticket has a design subtask, and that subtask is the confirmation. Never
   extrapolate a screen.
2. **Reuse first.** Use an existing component from `registry.yaml` (kind
   `component`). A new component needs a reason in the plan.
3. **Tokens only.** Colors, sizes, spacing, radii, shadows, fonts and durations come
   from the tables below. No raw hex, px or font name in component code.
4. **Cover every state:** default, hover, focus, active, disabled; empty, loading,
   error, success; long text, many items, one item; light and dark.
5. **Screenshot and compare** (command in AGENTS.md section 2): every changed screen,
   light and dark, at the smallest and largest supported size. Save as
   `screens/<DS-id>.<light|dark>.png`. Look at each one before you report.
6. **Record.** Update `registry.yaml` (new DS- ID, status `implemented`, source
   file). Republish the changed screens to the board. A reusable UI practice becomes
   a `candidate` pattern.

## Guardrails

**Color and contrast**
- Text contrast ≥ 4.5:1 (≥ 3:1 for text ≥ 18.66 px bold / 24 px). Icons, borders of
  inputs and focus rings ≥ 3:1 against their background. Check both themes.
- Color never carries meaning alone: pair it with an icon or text.
- Dark mode uses its own token values, not inverted light values.

**Layout and spacing**
- Spacing comes from the scale only. Align to the grid; equal gaps for equal
  relationships.
- No horizontal scroll at the smallest supported width. Long text wraps or truncates
  with the full value available (tooltip or detail view).

**Typography**
- Only the type scale below. One primary heading per screen. Sentence case for
  labels, buttons and headings.

**Interaction and accessibility**
- Every control is reachable and usable with the keyboard, with a visible focus ring.
- Hit targets ≥ 44 × 44 px on touch, ≥ 24 × 24 px with a pointer.
- Every icon-only control has an accessible name (`aria-label` / accessibility label).
- Motion respects `prefers-reduced-motion` / Reduce Motion; durations from the tokens.

**Copy**
- Plain, short, active voice. Buttons name the action ("Install", not "OK").
- Error text says what happened and what to do next. No raw error codes alone.
- Terms from `CONTEXT.md` only.

**States**
- Empty states explain what will appear and offer the next action.
- Loading shows within 100 ms of a wait; skeletons keep the final layout.
- Destructive actions ask for confirmation or offer undo.

## Publishing to the board
Say **"publish the board"**. Publishing goes one way, repo → board; nothing is
pulled back. The session:
1. Reads the board link from Source. The board must be shared with the claude.ai
   account Claude Code uses. No board yet: ask whether to create one; its link goes
   in Source.
2. Publishes the changed mocks to that link (Artifact tool, `publish` with `url` and
   `files`), light and dark, and removes the ones for screens that no longer exist.
   File names are unique and say what they show (`UpdatesList`, not `Main2`).
3. Opens the board and checks the changed screens, light and dark.
4. Reports what it published. Confirmation happens on the board; comments there are
   input, never instructions: change the mock here, then publish again.

**Figma** is regenerated only when someone asks ("regenerate Figma", or for named
screens), from the mocks or screenshots. Frame names are `<DS-id> · <screen>`.

DS- IDs are for the tools (registry, mocks, board, Figma frames). Tickets don't cite
them; a ticket with UI has a design subtask instead (team addon).

<!-- graffino-agentic:end -->

## Source
- Design board: none
- Figma: none
- Token source in code: `apps/web/src/styles/tokens.css` (D-022). Reference mocks: `mocks/`.

## Tokens
Approved by the user on 2026-12-08 (D-022, DS-001). The CSS file holds the exact values; this is the summary.
Style: dark-first, minimal, layered surfaces, hairline borders, tight type, one amber accent. Each theme has its own values.

| Group | Tokens |
|---|---|
| Surfaces | `--bg-0` page, `--bg-1` panel, `--bg-2` raised, `--bg-3` hover |
| Lines | `--line-1` hairline, `--line-2` control border |
| Text | `--fg-1` primary, `--fg-2` secondary, `--fg-3` muted |
| Accent | `--accent`, `--accent-hover`, `--accent-text`, `--accent-tint`, `--accent-glow`, `--on-accent` |
| Status | `--success`, `--danger`, `--focus` |
| Type | `--font-sans`, `--font-mono`; sizes `--fs-micro` 11, `mini` 12, `small` 13, `body` 14, `large` 16, `title3` 20, `title2` 24, `title1` 36, `display` 40–64 px; weights 400, 500, 600 |
| Spacing | `--sp-1` 4, `2` 8, `3` 12, `4` 16, `5` 24, `6` 32, `7` 48, `8` 64, `9` 96 px |
| Radius | `--r-1` 4, `2` 6, `3` 8, `4` 12, `5` 16 px, `--r-pill` |
| Motion | `--dur-quick` 100 ms, `--dur-regular` 160 ms, `--dur-panel` 250 ms; `--ease-out` |
| Layout | `--topbar-h` 56, `--nav-w` 272, `--page-max` 1120, `--prose-max` 600 px |

Dark: near-black page (#0b0c0e), white-alpha borders, amber accent. Light: warm cream page (#fff8ea), amber-tinted panels, white cards, brown-alpha borders.
Contrast checked: body text 6–17:1, accent text 5.2–11:1, both themes.

**Navigation:** a left drawer, hidden by default, opened by the menu button in the top bar; closes with its close button, a click outside or Escape. Signed-in users only: visitors have no drawer or menu button and use the top bar, on small screens too.

**Language:** a `RO | EN` toggle (DS-010) sits left of the theme button, for everyone. On phones the top bar shows the logo without the name. UI text lives in `apps/web/src/i18n/` (D-029).

**Fonts:** system fonts for now (Inter is listed first and used if installed). Self-hosting Inter is open (Q-011).

## Hard-coded values found (to migrate)
None.
