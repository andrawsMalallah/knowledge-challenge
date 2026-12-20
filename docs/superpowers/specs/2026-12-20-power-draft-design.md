# Power draft: 5 powers, each team picks 3 before the match

## Why

The match gets more strategy and more variety: two new powers join the current three, and each team builds its own set of 3 before the game starts, in turns, right after the category picks. The host must always see clearly whose turn it is to pick.

## Decisions made by the user (2026-12-20)

- Powers go from 3 to **5**: the current Risk (مخاطرة النقاط), Poisoned Gift (الهدية المسمومة) and Steal (خطف السؤال), plus **Lock out** (إغلاق السؤال) and **Two answers** (إجابتان).
- **Each team picks its own 3** of the 5. The two teams' picks may overlap.
- **Order:** categories first, then powers. *Changed later on 2026-12-20 by the user:* both steps are picked in **blocks**, not alternating. For categories, the team that starts the match picks all of its half first, then the other team. For powers, the other team picks all 3 first, then the starter.
- **"اختيار عشوائي" (random selection)** fills the categories **and** both teams' 3 powers at random.
- The setup screen may be redesigned to look polished, but it must match the app's current dark theme and orange accent.
- When this is done, suggest more adventurous, fun power ideas for later (not built now).

## The two new powers

| Power | Id | When | Effect |
| --- | --- | --- | --- |
| Lock out (إغلاق السؤال) | `lockout` | On your turn, before picking a question (like Risk) | Only your team can score this question: the other team gets no 15-second chance and cannot Steal it. Correct → normal points; otherwise nobody scores. |
| Two answers (إجابتان) | `two-answers` | On your turn, before picking a question (like Risk) | Your team may give two answers; the host counts it correct if either one is right. Scoring is normal, including the other team's normal 15-second chance. |

Both follow the existing power rules: once per match, one power active per question, cancellable until the question is shown.

## Goals

- A team can use only the powers it drafted. Steal is offered only if the stealing team drafted it.
- Lock out: the result screen and the correction screen offer only the locked team or "لا أحد"; the timer skips the 15-second rebound; the engine rejects the other team as an outcome.
- Two answers: the question screen shows a clear notice that the team may give two answers.
- Setup shows one prominent banner in the current team's color: step (1 of 2: categories, 2 of 2: powers), the team's name, and what to pick. Each power card shows its name, a one-line rule and which team(s) took it; each team has a tray showing its picks (0–3).
- "إنشاء اللعبة" (Create game) stays disabled until all categories are chosen and both teams have 3 powers.

## Non-goals

- No changes to Risk, Gift or Steal rules, scoring, tiebreakers or the question bank.
- No hidden or secret picks: everyone sees the same screen.
- The additional power ideas are a list in the final message only.

## Anti-goals (failure even if it "works")

- An old saved game or backup fails to load or loses its powers. Saves without a draft keep all three original powers.
- The host can't tell at a glance whose turn it is during setup.
- A team can use a power it didn't pick.

## Constraints

- Saves stay `version: 1`. The new `Team.powers` field is optional. When it is missing, the team has `['risk', 'gift', 'steal']`.
- No new npm packages. Text is Arabic and the layout is RTL. Styles go in `src/styles/global.css` using the existing `--color-*` tokens and `--team-color`. Dark text is used on the yellow team color.
- Accessibility: buttons have `aria-pressed`, the turn banner is `aria-live="polite"`, and keyboard focus is visible.

## Approaches considered

1. **Draft stored on each team (chosen).** Add `powers?: Power[]` to `Team` and write it when the match is created. Every availability check reads the team's set. The rules stay in one place, and old saves fall back to the original 3.
2. A separate `draft` object on the session. This duplicates team data and needs more validation, and it gains nothing.
3. Keep all 5 for everyone and only hide powers in the UI. This was rejected: the engine would still accept powers that weren't drafted, so hiding them is not a real rule.

## My calls (correct me if wrong)

- **The power draft starts with the team that did not start the match.** The starter already got the first category and the first board turn. The picking order is derived from counts: the team with fewer picks goes next, and on equal counts the power starter goes. Removing a pick therefore stays consistent.
- Powers can be picked only after all categories are chosen. If the host then deselects a category, existing power picks stay, but new power picks are blocked until the categories are complete again.
- Clicking a power gives it to the team whose turn it is. Clicking a chip in a team's tray removes that pick. A team cannot take the same power twice.
- "إلغاء تحديد الكل" (Deselect all) clears both the categories and the powers.
- Power picks are saved with the setup preferences, as categories already are, so a reload keeps them. "New game" resets them.
- On a Lock out question, a correction cannot give the points to the other team.

## Left to the builder

- The exact card layout and spacing, within the theme.
- The exact wording of the one-line descriptions, following the table above.
