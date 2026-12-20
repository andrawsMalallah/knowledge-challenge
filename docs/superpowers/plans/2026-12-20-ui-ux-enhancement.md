# Bug Fixes, UI/UX Enhancement and "How to Play" — Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix what is broken in the game, make the whole interface consistent (colours, text, layout, buttons), and add a "How to play" page reachable from Home.

**Why (user, 2026-12-20):** a thorough look at the whole app for anything broken, then a full UI/UX pass. Question content must not be touched.

**Tech stack:** Svelte 5, TypeScript, `node:test`, Node 24. Styles live in `src/styles/global.css`. No new packages. RTL, dark theme, amber accent and Western digits stay.

**Status:** audit done, decisions answered (2026-12-20); **nothing built yet**.

---

## Part A — What is broken (audit findings)

Each finding was checked against the code; A1 and A2 were reproduced.

| # | Severity | What happens | Where |
|---|---|---|---|
| A1 | **High** | **"إنهاء بالتعادل" (end as draw) deletes the match.** On every tiebreaker screen it runs the same code as "إنهاء اللعبة": a delete warning, then Home. No draw result is ever shown. The engine still has a full early-draw result (`tie.earlyDraw`, `resumeEarlyDraw`, the "متابعة الجولة الفاصلة" button on the result screen), but nothing reaches it any more. | `gameActions.endTiebreakerAsDraw` → `endGameEarly` |
| A2 | **Medium** | **A team loses 200 points when a correction is opened while a Gift is selected.** If the host selects the Gift on the board and then presses "تراجع عن آخر نتيجة", the correction rebuilds the scores without the Gift's provisional +200, but the Gift stays selected. Cancelling or playing the Gift later then subtracts 200 again. Reproduced: the other team ends at −200 instead of 0. | `beginCorrection` / `confirmCorrection` with `activePower: 'gift'` |
| A3 | **Medium** | **"لعبة جديدة" deletes the saved match at once, with no warning.** One accidental tap on Home loses a match in progress. Every other destructive action asks first. | `setupController.startNewSetup` |
| A4 | Low | **On phones, "إظهار الإجابة" sits below the screen** during a timed question (measured at 759 px on a 758 px-high screen), so the host has to scroll while the clock runs. | `QuestionScreen`, `TieQuestionScreen` |
| A5 | Low | **Dead code.** The tiebreaker screen's "وقت الفريق الخاطف" timer label can never show (no power is active in a tiebreaker). The early-draw code is unreachable until A1 is fixed. | `TieQuestionScreen`, `tiebreaker.ts` |
| A6 | Low | **Save validation gaps** (only a hand-edited save can trigger them): a frozen question with no threshold or no record naming it; an active power that was never drafted. | `sessionValidation.ts` |

## Part B — UI/UX inconsistencies found

**B1. Colours and sizes have drifted.** `global.css` has about **30 one-off greys** besides the 11 tokens (`#303039`, `#34343c`, `#363740`, `#42424b`, `#555`, `#5b5b64`, `#62626a`, …). It also has **22 different font sizes** and **6 different screen breakpoints** (340/430/480/600/700/900 px).

**B2. One action, several names.** Undoing a regular result is "تراجع عن آخر نتيجة" on the board, but "تصحيح آخر سؤال عادي" on the result and tiebreaker screens. "الرئيسية" appears in five button orders. Danger buttons sit in the middle of some rows (tiebreaker ready screen) and at the end of others.

**B3. Mixed voice in text.** Host instructions mix singular and plural ("اختر 6 تصنيفات" next to "اختاروا تصنيفاتكم"), and some hints repeat what a button says.

**B4. Pre-question screen:**
- It doesn't show whose question it is, although every other question screen does.
- An amber box always says "لا توجد قوة نشطة", which looks like a warning.
- It stacks five full-width buttons. "العودة للوحة" and "إلغاء الاختيار" both go back to the board, and the difference isn't explained.

**B5. Board:**
- Whose turn it is lives in a separate card; the turn team's score card isn't highlighted.
- The powers panel is collapsed by default and only shows the turn team's powers. Nothing on the board shows which powers each team has left.
- A category without an image still gets a large empty banner.

**B6. The tiebreaker question screen** lays out the team badges below the question, unlike the regular question screen (above). Its button order also differs.

**B7. Home:**
- The saved-match card sits above the hero, with its own delete button.
- "31 / 36" doesn't say what it counts.
- "متابعة اللعبة المحفوظة" wraps to two lines on phones.
- There is no help.

**B8. Accessibility leftovers:**
- Power cards lack `aria-pressed`.
- Radio inputs repeat their visible label in `aria-label`.
- Some muted greys on `--color-surface` need a contrast check (WCAG AA, 4.5:1).

## Part C — "How to play" page (كيف تلعب؟)

- **Home gets a third button**, `كيف تلعب؟`, next to لعبة جديدة / متابعة اللعبة المحفوظة. It opens a new screen, `how-to-play`.
- **The page needs no saved game and works offline.** It is part of the app bundle, with no fetch.
- **Sections, short and scannable,** each with a heading, 2–4 lines and, where it helps, a small example:
  1. الفكرة: two teams, one host, the highest score wins.
  2. تجهيز المباراة: the three setup pages.
  3. اللوحة والأدوار: own questions, 200/400/600, taking turns.
  4. السؤال والمؤقت: 60 seconds, then 15 for the other team.
  5. النقاط
  6. القوى الخاصة: the five powers as cards.
  7. مكافأة التجميد: the secret freeze and its reveal.
  8. تصحيح خطأ
  9. الجولة الفاصلة
  10. نهاية المباراة
- **One source of truth:** the power names and rules come from `POWER_LABELS` / `POWER_DESCRIPTIONS`, and numbers (200 Gift, 1200, Steal +200, timer seconds, thresholds) from the config constants. The page can never disagree with the game.
- **Navigation:** a "رجوع" button at the top and the bottom. A small table of contents links to each section.
- The README's player guide stays the long version. The page is the in-game short version.

---

## Decisions (answered by the user, 2026-12-20)

1. **End as draw → show a draw.** The match ends as a draw on the result screen and stays saved, so "متابعة الجولة الفاصلة" can resume it.
2. **Gift and undo → disable undo** while any power is selected on the board, with a short hint to cancel the power first. The engine also refuses to start that correction.
3. **New game → ask first** when a saved match exists, with a red confirm button.
4. **Home → متابعة اللعبة المحفوظة is the amber button** when a saved match exists; لعبة جديدة and كيف تلعب؟ are secondary. Without a saved match, لعبة جديدة is amber.
5. **Board powers → open by default, plus chips** showing each team's remaining powers under its score. *(Later changed by the user: the chips were removed from the scoreboard; only the open powers panel remains.)*

### The questions as they were asked

1. **A1, end as draw:** should "إنهاء بالتعادل" (a) **show a draw result**, keeping the match so "متابعة الجولة الفاصلة" can resume it (recommended: this is what the engine was built for), or (b) **stay as "end and delete"** but be renamed so it doesn't promise a draw?
2. **A2, Gift and undo:** (a) **disable "تراجع عن آخر نتيجة" while a power is selected on the board**, with a one-line hint (recommended: simple and impossible to get wrong), or (b) keep undo available and carry the Gift's +200 through the correction?
3. **A3:** ask before "لعبة جديدة" replaces a saved match (recommended), or keep it instant?
4. **Home order:** with a saved match, should **متابعة اللعبة المحفوظة** be the main (amber) button, with لعبة جديدة and كيف تلعب؟ as secondary? Without a saved match, لعبة جديدة is the main button.
5. **Board powers:** open the powers panel by default and show each team's remaining powers as small chips under its score?

## Tasks (in order; each ends with tests, check, build and a browser check in the `127.0.0.1` test tab)

### Task 1 — Fix A1–A3 (test-first)
- [ ] A1: failing engine tests for the chosen draw behaviour, then the fix. Remove the unreachable code it leaves.
- [ ] A2: a failing test reproducing the −200, then the fix: an engine guard in `beginCorrection` plus the disabled button.
- [ ] A3: a confirmation popup when a saved match exists.

### Task 2 — How to play page
- [ ] Add a `how-to-play` screen, a `HowToPlayScreen.svelte` reading its content from game constants, and a third Home button.
- [ ] A test that the page's numbers and power list come from the config: every power in `ALL_POWERS` appears, and the Gift/Steal/timer numbers match the constants.

### Task 3 — Design tokens and type scale (B1)
- [ ] Replace the one-off greys with a small token scale (`--color-border-subtle/strong`, `--color-text-muted`, …), keeping today's look.
- [ ] Cut the font sizes to 6 steps and the breakpoints to 3 (430 / 600 / 900).
- [ ] Before/after screenshots of every screen at 375 and 1280 px; nothing may shift unintentionally.

### Task 4 — Words and buttons (B2, B3)
- [ ] One label per action across all screens.
- [ ] One button order everywhere: main action → secondary actions → الرئيسية → danger last.
- [ ] Text voice: the host is addressed in the singular ("اختر"), teams in the plural ("اختاروا"). Fix the strings that break this. Question content is not touched.

### Task 5 — Screen layouts (A4, B4–B7)
- [ ] Question screens: a sticky action bar on phones so "إظهار الإجابة" is always visible.
- [ ] Pre-question: team badges, no "لا توجد قوة نشطة" box, and clearer back actions.
- [ ] Board: highlight the turn team's score card, the powers panel per decision 5, and compact banners for categories without an image.
- [ ] Tiebreaker screens: the same layout as the regular ones.
- [ ] Home: the merged hero per decision 4, and "31 من 36 سؤالًا".

### Task 6 — Accessibility and wrap-up (B8, A5, A6)
- [ ] `aria-pressed` on power cards, the duplicate labels removed, and a contrast check on muted text.
- [ ] Validation gaps (A6) closed, with tests.
- [ ] README updated, AGENTS.md / memory.md notes, and a fresh reviewer on the whole branch.

## Not in scope
- Question and category content (user rule).
- New game rules or powers.
- The admin panel's internals (only shared tokens apply to it).
