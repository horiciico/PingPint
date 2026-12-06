# Open questions: gameplay

## Q-004 · How does a game run from start to winner, and which screens exist?
- **Status:** answered 2026-12-04
- **Blocks:** game flow, UI
- **Who answers:** the user
- **Answer:** `docs/REQUIREMENTS.md`: host on a laptop, players on phones, a projection screen; states lobby, question, results, leaderboard, final.

## Q-005 · How do players join, do they need an account, and do they play alone or in teams?
- **Status:** answered 2026-12-06
- **Blocks:** join flow, accounts
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md`: players join with a code or QR and a name, or as teams. Accounts and devices per team are not stated.
- **Answer:** Players join with a code or QR and a name, without an account. Anyone can create an account and host a game (D-017). Open: how a team score is computed, and whether team members share a phone; both move to Q-007.

## Q-006 · How many players per game and games at once must work?
- **Status:** deferred
- **Blocks:** server design, hosting size
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md`: 80 phones in a pub, a load test with 100 simulated clients, a real event with at least 20 players. Concurrent games are not stated.
- **Answer:** The maximum capacity of one game is 100 players (D-018). Still open: the maximum number of games at once on one server; the user has no number yet.

## Q-007 · Which question types exist, and how do scoring, rounds and tie-breakers work?
- **Status:** deferred
- **Blocks:** data model, scoring
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md`: multiple choice, true/false, numeric with tolerance, ordering, image; rounds, speed bonus, streaks, double value. Formula and tie-breakers are open. Team score method and phones per team are also open. The user will decide when scoring is designed (2026-12-06). Agent proposal, not confirmed: base points plus a linear speed bonus, a capped streak bonus, double value x2, ties by total response time, fixed numeric tolerance, all-or-nothing ordering.

## Q-008 · How does latency compensation work, and what happens on disconnect or late join?
- **Status:** investigating
- **Blocks:** game protocol, scoring (D-002, D-003)
- **Who answers:** the user
- **Proposed answer:** `docs/REQUIREMENTS.md`: periodic RTT, a justified fraction, a cap, documented limits, state recovery on reconnect. Fraction, cap, deadline rule and late join are open. The user left it open on 2026-12-06 (D-009 fixes only the principle). Agent proposal, not confirmed: median of the last 5 round-trip samples, apply 80%, cap 2000 ms; accept an answer arriving no later than the deadline plus that compensation; late join allowed with scoring from the current question; each phone keeps a session token to recover state.

## Q-019 · Is an event the same as a game?
- **Status:** open
- **Blocks:** data model, event history
- **Who answers:** the user
- **Proposed answer:** an event is one evening and contains one or more games (agent proposal; `docs/REQUIREMENTS.md` says "event history", CONTEXT.md defines a game as one live run).
