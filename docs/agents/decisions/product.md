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

## D-036 · A banned user can log in and see why, and nothing else
- **Status:** approved
- **Date:** 2026-12-21
- **Rule:** An admin can ban any user except themself and the admin from the server's settings, for 1, 7 or 30 days or until an admin lifts it, with a required reason. A banned user can still log in, ask who they are and log out; every other route of the server answers `403 banned`, also for a session from before the ban, and the web app shows only the banned screen (reason and end date, and Log out) at every address. A ban with an end stops by itself (it is judged per request, no job). Quizzes are kept; the user is not emailed.
- **Why:** The user's answers in the chat: a banned user sees why when logging in and can do nothing but leave; a deleted account is a different, final action (D-034).
- **Rejected:** an email to the banned user; a daily job that ends bans; blocking the login itself (the user could not see why)
- **Evidence:** user's answers and approval of the mocks (DS-018, DS-019) in the chat, 2026-12-21
- **Source:** user · confidence high
- **Confirmed:** 2026-12-21

## D-037 · One forbidden-word list, single words, stored without capitals or diacritics
- **Status:** approved
- **Date:** 2026-12-21
- **Rule:** The forbidden words are one list for Romanian and English, edited by any admin. A word is one run of letters or digits, 2 to 40 characters. It is stored lowercased and without diacritics (`normalizeWord` in `packages/shared/src/words.ts`), so "Țigară" and "tigara" are one word, and matching a quiz (step 11) normalizes text the same way. The list is not paged: one page sorted A to Z, with a search box. Removing a word asks nothing.
- **Why:** The user's answers in the chat (one list, single words, no diacritics, one at a time, any admin, no paging, search box). One shared function keeps the list and the matcher from disagreeing.
- **Rejected:** several words in one add; phrases; a list per language; a confirmation before removing
- **Evidence:** user's answers and approval of the mock (DS-020) in the chat, 2026-12-21
- **Source:** user · confidence high
- **Confirmed:** 2026-12-21

## D-038 · A quiz with a forbidden word is saved, flagged for review and named to the host
- **Status:** approved
- **Date:** 2026-12-22
- **Rule:** Every save of a quiz checks the whole quiz (title, description, questions, answers) against the forbidden-word list (D-037). A match saves the quiz anyway and sets its review state to `PENDING_REVIEW`, also when an admin approved it before; a quiz that cannot be hosted until an admin approves it. A save with no match sets `APPROVED`, so removing the word clears it (a quiz an admin rejected stays blocked: that rule comes with the review queue). The check runs once, inside the save: nothing is checked while the host types. The save answers with the words found; the editor then shows a notice naming them, saying the admin was notified and the quiz cannot be hosted until approved. The quiz card on the dashboard shows an "Under review" badge while the state is `PENDING_REVIEW`. The words are not stored: a host who reopens the quiz sees only the badge. The admin is told in the app only (a review queue and counter, a later step), never by email. The block on hosting applies once games exist.
- **Why:** The user's answers in the chat: the check is made once on save, nothing happens when all is good, the warning appears right after the click and names the words so the host can fix them, and a badge on the card afterwards. A live check would query the server on every word typed.
- **Rejected:** a check while typing; giving the list to the browser; a warning that does not name the words; storing the found words; an email to the admin
- **Evidence:** user's answers and approval of the plan in the chat, 2026-12-22
- **Source:** user · confidence high
- **Confirmed:** 2026-12-22

## D-039 · An admin approves or rejects a flagged quiz; a rejection is final until the host asks again
- **Status:** approved
- **Date:** 2026-12-23
- **Rule:** A quiz has three review states: `APPROVED`, `PENDING_REVIEW`, `REJECTED`. An admin decides only on a quiz in `PENDING_REVIEW`. Approve sets `APPROVED`, which holds until a later save matches a forbidden word again (D-038). Reject sets `REJECTED` with a required free-text reason of 1 to 255 characters, which the host sees on the quiz. The quiz is kept but cannot be hosted. A save of a `REJECTED` quiz keeps it `REJECTED` whatever the text says. The host may ask for another review of a `REJECTED` quiz at any time, with no change needed; that sets `PENDING_REVIEW` and puts the quiz back in the queue. The reason stays, and marks the quiz as rejected before: a later save, even one with no forbidden word, leaves it `PENDING_REVIEW`. Only an admin's approval, which clears the reason, unblocks it. Any admin may decide on any quiz, also their own. The queue is its own page, `/admin/review`, a new item under "Admin" in the side menu: oldest first, ten to a page, the found words computed when viewed, and the count of waiting quizzes shown on that page only. There is no email. The block on hosting applies once games exist.
- **Why:** The user's answers in the chat, 2026-12-23: the reason is free text up to 255 characters; the rejection is final, and the quiz returns to the queue only when the host asks again, with no change required; the count belongs on the Pending reviews page, a page of its own in the nav under "Admin". The count badge in the side menu that was left out here is added by D-042.
- **Rejected:** an email on a decision; a rejection that lifts when the host edits; a reason chosen from a fixed list; a confirm dialog on Approve
- **Evidence:** user's answers and approval of the mocks and proposal in the chat, 2026-12-23
- **Source:** user · confidence high
- **Confirmed:** 2026-12-23

## D-040 · Adding a forbidden word scans the approved quizzes in the background
- **Status:** approved
- **Date:** 2026-12-23
- **Rule:** When an admin adds a word to the list (D-037), the server answers at once and then checks every quiz in `APPROVED` against that one new word, in the background, in batches of 50 with a pause between batches so requests keep being served. A quiz that holds the word becomes `PENDING_REVIEW` and appears in the review queue (D-039); its `updatedAt` is not changed. Quizzes already `PENDING_REVIEW` or `REJECTED` are left alone. A quiz that changed since it was read is skipped, because every save already checks the whole quiz (D-038). One scan runs at a time: words added meanwhile wait and are checked together in one more pass. Nothing is stored about the check and nobody is emailed: a scan cut off by a restart is lost, and the host sees only the Under review badge, and learns the words by pressing Save (D-038). Removing a word scans nothing.
- **Why:** The user's answers in the chat, 2026-12-23: scan all approved quizzes as soon as a word is added; losing a scan on restart is fine, since keeping state costs more than starting again. At about 5,600 approved quizzes the scan reads a few tens of MB and ends in seconds; the match against one word costs microseconds per quiz.
- **Rejected:** a jobs table or worker that survives restarts; matching in SQL (it would duplicate the matching rules of D-037); rechecking against the whole list (it would send quizzes an admin already approved back to the queue for words already seen); storing the found words to show them on reopening
- **Evidence:** user's agreement to the plan and the numbers in the chat, 2026-12-23
- **Source:** user · confidence high
- **Confirmed:** 2026-12-23

## D-041 · An admin lands on a dashboard, and the menu gets an Admin section
- **Status:** approved
- **Date:** 2026-12-23
- **Rule:** `/admin` is the admin dashboard, the page an admin lands on after logging in (D-031). It shows three cards: the number of quizzes waiting for review (with a link to the queue), the live sessions, and the new users of the last 7 days (a total and a bar for each of 7 rolling 24-hour periods, the last one labelled Today, with a link to the user list). The live-sessions card is a placeholder, `0` with a Coming soon tag, until games exist: when hosting is built it shows the real count and the tag goes. The user list moves to `/admin/users`; `/admin/words` and `/admin/review` stay. For an admin the side menu keeps the Play and Host sections as they are and the group once called Platform is called Admin: Dashboard, Users, Forbidden words, Pending reviews, in that order. A host never sees it.
- **Why:** The user's request in the chat, 2026-12-23: an Admin section in the menu with the user management tab, the word list and the dashboard; the dashboard is what an admin sees first, with pending reviews, live sessions and an overview of new users in the last 7 days. The user accepted the placeholder for now, asked that it be removed when hosting is implemented, accepted the bars if cheap, and asked that Play and Host stay in the menu.
- **Rejected:** a chart library for the bars; days cut at a fixed time zone (the 7 periods are rolling 24 hours, labelled in the browser's time zone)
- **Evidence:** user's request, answers and approval of the mock (DS-027) in the chat, 2026-12-23
- **Source:** user · confidence high
- **Confirmed:** 2026-12-23

## D-042 · The Pending reviews entry in the admin menu carries a count marker
- **Status:** approved
- **Date:** 2026-12-23
- **Rule:** In the admin's side menu the Pending reviews entry shows a small red circle in its top right corner with the number of quizzes waiting for a decision, `9+` from ten up, and nothing at 0. A screen reader hears the number after the entry name ("Pending reviews 3 waiting"); the circle itself is hidden from it. The number is `pendingReviews` of `GET /api/admin/stats` (C-019), no new route. It is fetched when an admin opens the app and again after an admin approves or rejects a quiz (including finding that another admin already decided); it is not refreshed on a timer, so a quiz flagged meanwhile shows on the next page load or the next decision. Only admins see it; a host's menu does not change.
- **Why:** The user's request in the chat, 2026-12-23: a small red circle in the top right corner of the Pending reviews entry with the number, or 9+ above nine. The user approved the mock (DS-028) and the refresh rule, and so reversed the earlier choice against a menu badge (D-039, D-041).
- **Rejected:** refreshing on a timer or a socket (a request a minute per open admin tab, or a connection, for a small convenience); a new route for the number (C-019 already has it); a badge on the Dashboard entry
- **Evidence:** user's request, approval of the mock (DS-028) and of the proposal in the chat, 2026-12-23
- **Source:** user · confidence high
- **Confirmed:** 2026-12-23
