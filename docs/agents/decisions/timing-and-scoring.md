# Decisions: timing and scoring

## D-002 · A slow connection must not cost the fast-answer bonus
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** Speed scoring compensates for network latency, up to a documented cap (D-009).
- **Why:** Bad venue Wi-Fi must not make a player lose the fast-answer bonus; this sets PingPint apart. A cap is needed so the compensation cannot be exploited.
- **Rejected:** none discussed
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high
- **Owner note:** reworded on 2026-12-06 to add the cap (approved by the user).

## D-006 · The server's clock decides
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** Each answer is stamped with the server's time on arrival and compared with the question's start time. Clients show the remaining time from a measured clock offset.
- **Why:** Client clocks cannot be trusted for fair scoring.
- **Rejected:** client-side timestamps
- **Evidence:** user approval in the chat, 2026-12-06; `docs/REQUIREMENTS.md` (Cerințe tehnice)
- **Source:** user · confidence high

## D-009 · Capped latency compensation
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The measured round-trip time of each client is sampled periodically. A justified fraction of it is applied to the response time. The compensation has a cap. Fraction, cap and limits are set and documented in a later decision (Q-008).
- **Why:** Slow connections must not lose the speed bonus, and the compensation must not be exploitable.
- **Rejected:** uncapped compensation; no compensation
- **Evidence:** user approval in the chat, 2026-12-06; `docs/REQUIREMENTS.md` (Twist)
- **Source:** user · confidence high

## D-010 · One answer per device, in arrival order
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** A device has one answer per question. A double tap counts once. The server processes answers in arrival order, loses none, and never blocks the host screen.
- **Why:** Fair scoring and a stable host screen at 100 answers in one second.
- **Rejected:** last answer wins
- **Evidence:** user approval in the chat, 2026-12-06; `docs/REQUIREMENTS.md` (Twist, Anti-abuz)
- **Source:** user · confidence high
