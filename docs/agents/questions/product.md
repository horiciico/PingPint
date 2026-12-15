# Open questions: product

## Q-001 · What are the requirements, and what must the first version do?
- **Status:** answered 2026-12-04
- **Blocks:** all feature planning
- **Who answers:** the user
- **Answer:** `docs/REQUIREMENTS.md`: the first version covers the must requirements and the Definition of Done.

## Q-002 · Which features that Kahoot charges for must PingPint include?
- **Status:** investigating
- **Blocks:** feature scope
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md` names no paid Kahoot feature. It criticises monthly cost, player limits and crashes in a full room.

## Q-003 · Is there a business model (free, per venue, per event)?
- **Status:** open
- **Blocks:** payments, plans, limits
- **Who answers:** the user

## Q-009 · Who writes quizzes, and is there a shared library, import or AI generation?
- **Status:** investigating
- **Blocks:** quiz editor, data model
- **Who answers:** the user
- **Proposed answer:** platform users write their own quizzes; `docs/REQUIREMENTS.md` requires an editor and CSV import. A shared library and AI generation are not listed.
- **Answer so far:** 2026-12-14: hosts write their own quizzes, each private to its creator (D-030). CSV import is not wanted for now. A shared library later and AI generation were not discussed.

## Q-010 · What is saved after a game, and are there bar features such as prizes or sponsors?
- **Status:** investigating
- **Blocks:** data model, leaderboards
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md` requires event history, per-question statistics and exportable final results. Bar features are not listed.

## Q-011 · What are the branding, colors, fonts and mood?
- **Status:** investigating
- **Blocks:** logo, final fonts
- **Who answers:** the user
- **Proposed answer:** colours and mood are decided (D-022). Still open: the real logo (the app has a placeholder mark) and whether to self-host Inter (system fonts for now).

## Q-022 · Should the emails be in the chosen language?
- **Status:** answered
- **Blocks:** nothing now
- **Who answers:** the user
- **Answer:** yes. Each email is in the language the frontend is showing, with no default (D-029). 2026-12-14.
