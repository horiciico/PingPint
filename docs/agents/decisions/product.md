# Decisions: product

## D-004 · Romanian and English
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** The platform supports Romanian and English.
- **Why:** The user's language requirement.
- **Rejected:** none discussed
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-005 · Three roles: player, host, admin
- **Status:** approved
- **Date:** 2026-12-04
- **Rule:** Accounts and permissions use the roles player, host and admin.
- **Why:** The user named these roles.
- **Rejected:** none discussed
- **Evidence:** user's answers in the setup chat, 2026-12-04
- **Source:** user · confidence high
- **Confirmed:** 2026-12-14

## D-017 · Anyone can host; players join with a code
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** Anyone can create an account and create a game. A player joins a game with a code or a QR code and a name, without an account.
- **Why:** Like Kahoot: no sign-up for players.
- **Rejected:** accounts for players
- **Evidence:** user answer to Q-005, 2026-12-06
- **Source:** user · confidence high
- **Confirmed:** 2026-12-14

## D-018 · A game holds at most 100 players
- **Status:** approved
- **Date:** 2026-12-06
- **Rule:** The maximum capacity of one game is 100 players.
- **Why:** The user's capacity limit; it matches the load test with 100 clients.
- **Rejected:** none discussed
- **Evidence:** user answer to Q-006, 2026-12-06
- **Source:** user · confidence high

## D-029 · All frontend text goes through i18n, in Romanian and English
- **Status:** approved
- **Date:** 2026-12-14
- **Rule:** Every text the web app shows comes from `apps/web/src/i18n/`, in Romanian and English. The language is the saved choice, else the first browser language that is Romanian or English, else Romanian. A `RO | EN` toggle in the top bar, left of the theme button, changes it and remembers it in the browser. On phones the top bar shows the logo without the name. Text that users type stays as written. Each email is in the language on screen when it was asked for: the four requests that send one carry `language`, which is required (C-005).
- **Why:** The user's request and answers in the chat, 2026-12-14.
- **Rejected:** showing the server's English messages; a translation library
- **Evidence:** plan approved in the chat, 2026-12-14; emails: the user's request and plan approval, 2026-12-14
- **Source:** user · confidence high
- **Confirmed:** 2026-12-14

## D-030 · A quiz holds questions directly, is private to its creator and can be saved unfinished
- **Status:** superseded-by D-034
- **Date:** 2026-12-14
- **Rule:** A quiz is a list of questions, with no rounds. A question has at most 4 answers, at most one marked correct. Only its creator can read, change or delete a quiz; an admin cannot. A quiz is saved in any state, even empty: the server enforces upper limits (C-006), never completeness, and there is no draft state.
- **Why:** A skeleton editor to prove the concept. Rounds, other question types, images and CSV import are postponed, not removed from `docs/REQUIREMENTS.md`. A warning system for unfinished quizzes may come later.
- **Rejected:** requiring a title, question text, 2 answers and exactly 1 correct one on save (in the first spec of the quiz API); a draft state
- **Evidence:** user's answers and plan approval in the chat, 2026-12-14
- **Source:** user · confidence high

## D-034 · A quiz holds questions directly, is changed only by its creator and can be saved unfinished
- **Status:** approved
- **Date:** 2026-12-20
- **Rule:** A quiz is a list of questions, with no rounds. A question has at most 4 answers, at most one marked correct. Only its creator can change a quiz. An admin can also read and delete any quiz, giving a reason for a deletion. A quiz is saved in any state, even empty: the server enforces upper limits (C-006), never completeness, and there is no draft state.
- **Why:** The admin's job includes moderating quizzes.
- **Rejected:** an admin changing a quiz; a draft state
- **Evidence:** user's answers and plan approval in the chat, 2026-12-20
- **Source:** user · confidence high
- **Confirmed:** 2026-12-20

## D-035 · An email caused by an admin's action to someone not on the site is bilingual
- **Status:** approved
- **Date:** 2026-12-21
- **Rule:** An email sent because of an admin's action, to a user who is not on the site at that moment, is written in Romanian first and English second, in one message, and its request carries no `language`. The first case is the email about a deleted quiz. Every other email keeps D-029: it is sent in the language on the screen of the person who asked for it.
- **Why:** The user table has no language, and the admin's screen language says nothing about the recipient's. This is the only case for now.
- **Rejected:** the admin's screen language; a language stored per user
- **Evidence:** user's answers and plan approval in the chat, 2026-12-21
- **Source:** user · confidence high
- **Confirmed:** 2026-12-21
