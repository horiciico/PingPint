# Open questions: gameplay

## Q-004 · How does a game run from start to winner, and which screens exist?
- **Status:** answered 2026-12-04
- **Blocks:** game flow, UI
- **Who answers:** the user
- **Answer:** `docs/REQUIREMENTS.md`: host on a laptop, players on phones, a projection screen; states lobby, question, results, leaderboard, final.

## Q-005 · How do players join, do they need an account, and do they play alone or in teams?
- **Status:** investigating
- **Blocks:** join flow, accounts
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md`: players join with a code or QR and a name, or as teams. Accounts and devices per team are not stated.

## Q-006 · How many players per game and games at once must work?
- **Status:** investigating
- **Blocks:** server design, hosting size
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md`: 80 phones in a pub, a load test with 100 simulated clients, a real event with at least 20 players. Concurrent games are not stated.

## Q-007 · Which question types exist, and how do scoring, rounds and tie-breakers work?
- **Status:** investigating
- **Blocks:** data model, scoring
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md`: multiple choice, true/false, numeric with tolerance, ordering, image; rounds, speed bonus, streaks, double value. Formula and tie-breakers are open.

## Q-008 · How does latency compensation work, and what happens on disconnect or late join?
- **Status:** investigating
- **Blocks:** game protocol, scoring (D-002, D-003)
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md`: periodic RTT, a justified fraction, a cap, documented limits, state recovery on reconnect. Fraction, cap, deadline rule and late join are open.
