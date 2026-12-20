# Power Draft Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grow the powers from 3 to 5 (adding Lock out and Two answers) and have each team draft its own 3 on the setup screen, in turns, right after the category picks.

**Architecture:** Each team's drafted set is stored on `Team.powers` (optional; when it's missing, the team has the original 3). All availability rules in `src/engine/lifelines.ts` read that set. The draft order and random picks are pure helpers in a new `src/engine/powerDraft.ts`, called by `SetupController`. The setup UI gets two new components: a team-colored turn banner and a power draft panel.

**Tech Stack:** Svelte 5 (runes), TypeScript, Vite, `node:test`. Run Node 24 (`npm test`, `npm run check`, `npm run build`).

**Spec:** `docs/superpowers/specs/2026-12-20-power-draft-design.md`

## Global Constraints

- Saves stay `version: 1`. `Team.powers` is optional. Treat a missing value as `LEGACY_POWERS = ['risk','gift','steal']`.
- Power ids: `'risk' | 'gift' | 'steal' | 'lockout' | 'two-answers'`. Arabic labels: `إغلاق السؤال` (lockout), `إجابتان` (two-answers). Existing labels are unchanged.
- `POWERS_PER_TEAM = 3` goes in `src/config/gameConfig.ts`.
- No new npm packages. Styles go in `src/styles/global.css` with the `--color-*` tokens and `--team-color`. Use `LIGHT_TEAM_COLOR` for dark text on yellow. The layout is RTL.
- Follow the user's CLAUDE.md: descriptive names, comments that explain why, no dead code, reuse `ActionButton`/`OutcomeChoices`.
- Don't commit. The user commits by hand. The "Commit" steps below are checkpoints only: run the tests and stop.

## Review Focus

1. **Old saves and backups (no `powers` field) still load, and both teams keep Risk/Gift/Steal.** Test it in Task 1.
2. **A team can't use an undrafted power, even through `togglePower`.** The engine throws. Test it in Task 1.
3. **Lock out never pays the other team.** This covers scoring, correction to the other team, and the timer skipping the 15-second rebound. Test it in Tasks 1 and 4.
4. **The draft turn stays correct after removing a pick or changing the category count.** Test it in Task 2.
5. **Stored preferences with a bad power list (unknown id, duplicates, more than 3) are ignored, not crashed on.** Test it in Task 3.

---

### Task 1: Engine — five powers, team-owned sets, Lock out rules

**Files:**
- Modify: `src/types/game.ts` (`Power`, `Team`)
- Modify: `src/config/gameConfig.ts` (add `POWERS_PER_TEAM`)
- Modify: `src/engine/lifelines.ts`, `src/engine/rules.ts`, `src/engine/correction.ts`
- Modify: `src/services/sessionValidation.ts`
- Test: `tests/scoring.test.ts`, `tests/session-validation.test.ts`

**Interfaces:**
- Produces:
  - `type Power = 'risk'|'gift'|'steal'|'lockout'|'two-answers'`; `Team.powers?: Power[]`
  - `ALL_POWERS: readonly Power[]` (display order: risk, gift, steal, lockout, two-answers)
  - `LEGACY_POWERS: readonly Power[]`
  - `POWER_LABELS: Record<Power,string>`
  - `POWER_DESCRIPTIONS: Record<Power,string>` (one Arabic line each)
  - `teamPowers(team: Team): readonly Power[]`, all in `lifelines.ts`
  - `allowedOutcomes(power: Power|undefined, powerTeam: TeamId|undefined): Outcome[]` in `rules.ts`: returns `[powerTeam,'neither']` for lockout, otherwise `['A','B','neither']`

- [ ] **Step 1: Write the failing tests** in `tests/scoring.test.ts`:
  - `Lock out pays only the locked team`: `scoreDelta(400,'A','A','lockout','A')` deep-equals `{A:400,B:0}`, and `scoreDelta(400,'A','neither','lockout','A')` deep-equals `{A:0,B:0}`.
  - `Lock out rejects the other team as an outcome`: a scoring session with `activePower:'lockout', activePowerTeam:'A'`, where `confirmScoring(session,'B')` throws. Also, `setCorrectionOutcome` on a correction whose `lastRecord.power==='lockout'` with `'B'` throws.
  - `Two answers scores like a normal question`: `scoreDelta(600,'A',o,'two-answers','A')` equals `scoreDelta(600,'A',o)` for each outcome.
  - `A team cannot use a power it did not draft`: a board session where `teams.A.powers=['risk','steal','two-answers']`. `available(game,'gift','A')` is false and `togglePower(game,'gift','A')` throws. `available(game,'two-answers','A')` is true.
  - `Teams without a draft keep the original three`: `teamPowers({...team, powers: undefined})` deep-equals `['risk','gift','steal']`.
  - `Steal needs the stealing team to own it`: prequestion session where B's powers exclude steal, so `available(game,'steal','B')` is false.
- [ ] **Step 2:** In `tests/session-validation.test.ts`: accepts a team with `powers:['lockout','two-answers','risk']`; accepts a team without `powers`; rejects `powers` with an unknown id, a duplicate, or a length ≠ 3; rejects `used` containing a power not in `powers`; rejects a `lastRecord` with `power:'lockout'` whose outcome is the other team.
- [ ] **Step 3:** Run `npm test`. Expected: the new tests FAIL.
- [ ] **Step 4: Implement.**
  - Types and constants.
  - `scoreDelta`: lockout pays `points` to `powerTeam` only on `outcome===powerTeam`. Two-answers uses the normal branch.
  - `available`: return false when `!teamPowers(game.teams[actor]).includes(power)`. Lockout and two-answers go through `eligibility`'s existing non-steal path, so `eligibility` needs no change.
  - `confirmScoring` and `setCorrectionOutcome` throw `'هذه النتيجة غير ممكنة مع إغلاق السؤال'` when the outcome isn't in `allowedOutcomes`. For a correction, use `lastRecord.power/powerTeam`.
  - Validation: `isPower` accepts all 5. `powers` must be optional, exactly `POWERS_PER_TEAM` unique valid ids, with `used ⊆ teamPowers(team)`. A score record's outcome must be in `allowedOutcomes`.
- [ ] **Step 5:** Run `npm test` and `npm run check`. Expected: all pass, 0 errors.
- [ ] **Step 6: Checkpoint.** Stop and report; don't commit.

### Task 2: Pure draft helpers

**Files:**
- Create: `src/engine/powerDraft.ts`
- Test: `tests/power-draft.test.ts`

**Interfaces:**
- Consumes: `ALL_POWERS`, `POWERS_PER_TEAM`, `opposite`
- Produces:
  - `type PowerPicks = Record<TeamId, Power[]>`
  - `emptyPicks(): PowerPicks`
  - `nextPowerPicker(picks: PowerPicks, starter: TeamId): TeamId | undefined`: the team with fewer picks, or `starter` on equal counts. Returns `undefined` when both teams have `POWERS_PER_TEAM`.
  - `pickPower(picks, power): PowerPicks`: adds the power for `nextPowerPicker`. It's a no-op if the draft is complete or that team already has the power.
  - `removePick(picks, team, power): PowerPicks`
  - `randomPowerPicks(random?: () => number): PowerPicks`: each team gets 3 distinct powers, drawn independently.
  - `isDraftComplete(picks): boolean`

- [ ] **Step 1: Write the failing tests:**
  - With starter B, the order is B, A, B, A, B, A, then `undefined`.
  - Removing A's only pick when A=1, B=2 gives A's turn again. Removing one of B's picks at 2/2 gives starter B's turn.
  - `pickPower` ignores a duplicate for the same team, but the other team may take the same power.
  - `randomPowerPicks` with a seeded `random` gives 3 distinct valid powers per team, and the same seed gives the same result.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement. For the random picks, reuse the existing `shuffle` in `assignment.ts`. Export it if it isn't exported; don't write a second shuffle.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Checkpoint.**

### Task 3: Setup controller, preferences and match creation

**Files:**
- Modify: `src/app/setupController.svelte.ts`, `src/services/settings.ts`
- Modify: `src/components/layout/ScreenRouter.svelte` (pass the new props and handlers to `SetupScreen`)
- Test: `tests/settings.test.ts` (create it; stub `localStorage` with a `Map`-backed object on `globalThis`)

**Interfaces:**
- Consumes: Task 2 helpers
- Produces on `SetupController`:
  - `powerPicks = $state<PowerPicks>(emptyPicks())`
  - `powerStarter` (derived: `opposite(draftStarter)`)
  - `categoriesComplete` (derived)
  - `powerTurn: TeamId | undefined` (derived: `nextPowerPicker`)
  - `draftStep: 'categories'|'powers'|'done'` (derived)
  - `pickPower(power)`: ignored until `categoriesComplete`
  - `removePowerPick(team, power)`
  - `randomizeCategories()`: now also sets `powerPicks = randomPowerPicks()`
  - `clearSelectedCategories()`: now also empties the picks
- `SetupPreferences.powerPicks?: PowerPicks`: on load, each list must hold at most 3 unique valid ids, otherwise drop the field. It is saved by the existing `$effect`.

- [ ] **Step 1: Failing tests** in `tests/settings.test.ts`:
  - Valid `powerPicks` round-trips.
  - `powerPicks` with an unknown id, a duplicate or 4 items loads with `powerPicks` undefined, and the rest of the preferences survive.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - The settings changes.
  - The controller state and methods.
  - `startNewSetup` resets the picks.
  - `createGame` refuses with `'اختر 3 قوى لكل فريق قبل بدء اللعبة'` unless `isDraftComplete`, and writes `powers: [...powerPicks.A]` / `[...powerPicks.B]` into the teams.
- [ ] **Step 4:** Run `npm test` and `npm run check`. Expected: PASS, 0 errors.
- [ ] **Step 5: Checkpoint.**

### Task 4: In-game power UI and Lock out timer

**Files:**
- Modify: `src/components/screens/BoardScreen.svelte`: replace the hard-coded `boardPowers` with `teamPowers(turnTeam)` minus `'steal'`.
- Modify: `src/components/screens/PreQuestionScreen.svelte`: render the Steal button only if `teamPowers(game.teams[stealingTeam]).includes('steal')`.
- Modify: `src/components/screens/QuestionScreen.svelte`: notice lines for the active power (`two-answers`: `يمكن لفريق {name} تقديم إجابتين، وتُحتسب صحيحة إذا كانت إحداهما صحيحة`; `lockout`: `السؤال مغلق: لا فرصة للفريق الآخر`).
- Modify: `src/components/screens/ScoringScreen.svelte`, `CorrectionScreen.svelte`: build options from `allowedOutcomes`.
- Modify: `src/components/game/OutcomeChoices.svelte`: `teamOutcomeOptions(teams, allowed?: Outcome[])` filters by `allowed`.
- Modify: `src/app/timerLoop.svelte.ts`: `allowStealPhase` is also false when `snapshot.activePower === 'lockout'`.
- Modify: `src/engine/sessionQueries.ts` if `firstResponder` or the answer-turn badge assumes a rebound. The badge must not announce the other team's turn under Lock out.
- Test: `tests/scoring.test.ts`

- [ ] **Step 1: Failing test:** `tickTimer` with `allowSteal=false` from primary 1000 ms by 2000 ms gives `phase:'finished'`. This is already covered, so assert the lockout wiring instead. Extract the `allowStealPhase` rule into `sessionQueries.ts` as `allowsReboundPhase(game: Session, screen: string): boolean` and test that it is false for lockout and for shootout `tie-question`, and true otherwise.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement the file changes above. `timerLoop` calls `allowsReboundPhase`.
- [ ] **Step 4:** Run `npm test` and `npm run check`. Expected: PASS.
- [ ] **Step 5: Browser check** (dev server on port 5173):
  - Draft lockout for team A (Task 5 UI; until then, edit the save in DevTools).
  - Use it and let the timer run out. It should go straight to scoring with only A and "لا أحد".
  - Use Two answers and see the notice.
- [ ] **Step 6: Checkpoint.**

### Task 5: Setup screen redesign — turn banner and power draft

**Files:**
- Create: `src/components/setup/DraftTurnBanner.svelte`. Props: `step: 'categories'|'powers'|'done'`, `team: Team-like {name,color}|undefined`, `remaining: number`. Shows `الخطوة ١ من ٢ · التصنيفات` / `الخطوة ٢ من ٢ · القوى الخاصة`, then `دور {name}: اختر تصنيفًا` / `اختر قوة`. When done, it shows `اكتمل الاختيار — جاهزون للبدء`. It has a `--team-color` background tint and a team-colored border, `aria-live="polite"`, and dark text on yellow.
- Create: `src/components/setup/PowerDraft.svelte`. Props: `picks`, `teams` (names and colors), `turn`, `locked` (categories incomplete), `onPick`, `onRemove`. It shows:
  - Five cards in `ALL_POWERS` order, each with the label, the `POWER_DESCRIPTIONS` line, and a small dot in each team color that owns the power.
  - A card is disabled when `locked`, when the draft is complete, or when the turn team already owns it.
  - Two trays (one per team, `--team-color` header, `n/3`) with removable chips. Each chip has `aria-label="إزالة {power} من {team}"`.
  - While `locked`, a muted line: `أكملوا اختيار التصنيفات أولًا`.
- Modify: `src/components/screens/SetupScreen.svelte`:
  - Replace the two muted turn lines with `DraftTurnBanner`, placed just above the category picker and kept in view (`position: sticky; top` under the navbar).
  - Add `PowerDraft` after the category picker.
  - Rename the random button's meaning in its label: `اختيار عشوائي للتصنيفات والقوى`.
  - Disable "إنشاء اللعبة" until the draft is complete.
- Modify: `src/styles/global.css`: a new "Setup draft" section, reusing the card and accent tokens.

- [ ] **Step 1:** Implement the components and wire the props through `ScreenRouter`. These are UI-only components, so there is no unit test; behavior is covered by Tasks 2 and 3.
- [ ] **Step 2:** Run `npm run check`. Expected: 0 errors.
- [ ] **Step 3: Browser check at 375 px and at desktop width:**
  - The banner follows the turns through the categories, then the powers (starting with the non-starting team).
  - Removing a chip moves the turn back.
  - Random fills everything.
  - Deselect all clears everything.
  - Yellow team text is readable.
  - Keyboard Tab reaches every card and chip with a visible focus.
- [ ] **Step 4: Checkpoint.**

### Task 6: Player guide and final verification

**Files:**
- Modify: `README.md`:
  - The "Starting a match" steps (power draft, random fills both).
  - The "Special powers" table (add the two rows and the "each team drafts 3 of 5" rule).
  - The "at a glance" row.
- Local only, not in Git: add a line to the `AGENTS.md` developer reference on `Team.powers` and the legacy fallback. Add a `memory.md` session entry.

- [ ] **Step 1:** Update the docs.
- [ ] **Step 2:** Run `npm test`, `npm run check` and `npm run build`. Expected: all pass, and the build includes the bank validation.
- [ ] **Step 3: Full browser match:**
  - Draft, play one question with each new power, correct a Lock out result (the other team must not be offered), and finish.
  - Load a backup exported before this change (or a save without `powers`) and confirm that Risk, Gift and Steal still work.
- [ ] **Step 4: Report to the user.** List the changed files, what to test by hand, and the list of adventurous power ideas for later (spec requirement).
