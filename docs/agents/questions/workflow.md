# Open questions: workflow

## Q-016 · Is there a deadline, how much time per week, and who else works on this?
- **Status:** answered 2026-12-06
- **Blocks:** scope and sequencing
- **Who answers:** the user
- **Answer:** No deadline focus. The user works alone, with irregular hours.

## Q-017 · Which Git host is used, is the main branch master or main, and how are releases made?
- **Status:** open
- **Blocks:** push, release flow
- **Who answers:** the user
- **Proposed answer:** GitHub; the main branch is `master`. A release is a push to master that passes CI; it is deployed automatically (D-026). Waiting for the user to confirm.

## Q-018 · Are the terms in CONTEXT.md right, and is there other material to read?
- **Status:** open
- **Blocks:** approved vocabulary
- **Who answers:** the user

## Q-020 · Where, when and with whom is the real event, and who is the host to interview?
- **Status:** open
- **Blocks:** the Definition of Done in `docs/REQUIREMENTS.md`
- **Who answers:** the user
- **Proposed answer:** none yet. Needed: date, venue, organizer, host, expected players, question types used.

## Q-021 · Which linting, formatting and type-check tools do we use?
- **Status:** answered
- **Blocks:** nothing now
- **Who answers:** the user
- **Answer:** ESLint and `tsc`, with no automatic formatter (D-025). 2026-12-08, issue #8.
