# Freeze Bonus Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reward the third correct answer a team gives on the other team's questions by freezing one random unplayed question of the other team. The owner of a frozen question can't gain points on it.

**Architecture:**
- A new pure module, `src/engine/freezeBonus.ts`, derives the counters from `history` and applies or removes the freeze.
- `confirmScoring` and `confirmCorrection` call it after computing the new record.
- `additionalDelta` zeroes the owner's gains on a frozen tile.
- The UI only reads the derived values.

**Tech Stack:** Svelte 5, TypeScript, `node:test`, Node 24.

**Spec:** `docs/superpowers/specs/2026-12-20-freeze-bonus-design.md`

## Global Constraints

- In `src/config/gameConfig.ts`: `FREEZE_THRESHOLD_OPTIONS = [3, 4, 5]` and `DEFAULT_FREEZE_THRESHOLD = 3`.
- The threshold is per match: `Session.freezeThreshold?: 3 | 4 | 5`. Missing means off.
- Build this after the three-page setup (`2026-12-20-setup-pages.md`): its setting lives on page ①.
- Optional fields only: `Tile.frozen?: true` and `ScoreRecord.frozeQuestionId?: string`. Saves stay `version: 1`.
- Random choices use an injectable `random: () => number = Math.random` and the existing `shuffle` / `Math.floor(random() * n)`.
- Freeze rule: the tile owner's **positive** delta becomes 0. Negative deltas and the other team's deltas are unchanged.
- No commits (user rule): tasks end at checkpoints.

## Review Focus

1. **A correction that changes nothing never moves the ❄️.** Test it in Task 2.
2. **A correction that drops the count below 3 removes the freeze, even when the frozen tile was the corrected one.** Test it in Task 2.
3. **Risk on a frozen tile:** correct → 0, wrong → still loses points. Gift on a frozen 600: the opponent's 200 stays. Test it in Task 1.
4. **Old saves (no `history`, no `frozen`) load and play.** Test it in Task 3.
5. **The bonus is earned only once per team, even past 3 answers or after the frozen tile is played.** Test it in Task 2.

---

### Task 1: Frozen scoring rule

**Files:** `src/types/game.ts`, `src/config/gameConfig.ts`, `src/engine/lifelines.ts` (`additionalDelta`), `tests/freeze-bonus.test.ts` (new)

**Interfaces:**
- Produces: `Tile.frozen?: true`, `ScoreRecord.frozeQuestionId?: string`, `FREEZE_BONUS_THRESHOLD`.
- `additionalDelta(game, points, outcome)` reads the active tile's `frozen` flag.

- [ ] **Failing tests** on a frozen tile owned by A:
  - no power: A correct → `{A:0,B:0}`; B correct → `{A:0,B:points}`
  - Risk by A: correct → `{A:0}`; wrong → `{A:-points}`
  - Gift by A on 600: A correct → `{A:0, B:0}` net (the provisional 200 is already counted)
  - Steal by B: B correct → `B:+points`; A correct after → `{A:0}`
  - Two answers and Lock out: A correct → 0
- [ ] Run them and watch them fail. Implement. Run `npm test` → PASS. Checkpoint.

### Task 2: Earning, applying and correcting the freeze

**Files:** `src/engine/freezeBonus.ts` (new), `src/engine/correction.ts`, `tests/freeze-bonus.test.ts`

**Interfaces:**
- `opponentAnswerCount(game: Session, team: TeamId): number`: counts history records whose `outcome === team` and whose tile owner is the other team.
- `freezeStatus(game: Session, team: TeamId): { count: number; earned: boolean; frozenQuestionId?: string; lost: boolean }`
- `applyFreezeBonus(game: Session, record: ScoreRecord, random?: () => number, keepQuestionId?: string): Session`. It runs after a record is added or corrected:
  - If `record.outcome` reached the threshold with this record, and the other team has no frozen tile yet, freeze `keepQuestionId` when it is still unplayed; otherwise freeze a random unplayed tile of the other team.
  - It stores the choice on `record.frozeQuestionId`, in both `lastRecord` and `history`.
  - If there is no unplayed tile, the bonus is lost and nothing is stored.
- `confirmScoring(game, outcome, random?)` and `confirmCorrection(game, random?)` take an optional `random` and call `applyFreezeBonus`.
  - The correction starts from `original` (before the answer). If the original record had `frozeQuestionId`, first unfreeze that tile, then re-apply with `keepQuestionId = original record's frozeQuestionId`.

- [ ] **Failing tests:**
  - **The 3rd opponent answer freezes a random tile of the other team.** Use a seeded random and an exact tile id. A has 2 rebounds in history; A's 3rd → one B tile `frozen` and `lastRecord.frozeQuestionId` set.
  - **The 4th answer doesn't freeze again.**
  - **Answers on your own questions don't count.**
  - **A Steal counts.**
  - **The other team has no unplayed tiles → lost, nothing frozen,** and `freezeStatus().lost` is true.
  - **Correcting the 3rd answer to `'neither'` removes the freeze** and the count goes back to 2.
  - **A no-change correction keeps the same frozen tile** (run it 5 times with different seeds).
  - **Correcting a result to newly reach 3 freezes a tile.**
  - **Both teams can each earn one freeze.**
- [ ] Run → FAIL. Implement. `npm test` → PASS. Checkpoint.

### Task 2b: Threshold setting

**Files:** `src/services/settings.ts` (`freezeThreshold: 3 | 4 | 5 | 'off'`, invalid → default), `src/app/setupController.svelte.ts` (state, written into the new session), `src/components/setup/SetupSettingsPage.svelte` (`NumberRadioSetting`-style control `3 · 4 · 5 · إيقاف`), `tests/settings.test.ts`, `tests/freeze-bonus.test.ts`

- [ ] **Failing tests:**
  - **Preferences round-trip** `4` and `'off'`; an invalid value such as `2` loads the default `3`.
  - **With `freezeThreshold` 4,** the 3rd opponent answer doesn't freeze and the 4th does.
  - **With `freezeThreshold` missing (off),** nothing ever freezes.
- [ ] Run → FAIL. Implement. PASS. Checkpoint.

### Task 3: Save validation

**Files:** `src/services/sessionValidation.ts`, `tests/session-validation.test.ts`

- [ ] **Failing tests:**
  - **Accepts** one frozen tile per team.
  - **Rejects** two frozen tiles owned by the same team.
  - **Rejects** `frozen` with any value other than `true`.
  - **Rejects** a `frozeQuestionId` naming a non-frozen tile, or a tile owned by the record's outcome team.
  - **Accepts** an old session without `history` or `frozen`.
  - **Rejects** a `freezeThreshold` outside 3, 4 or 5.
- [ ] Run → FAIL. Implement. PASS. Checkpoint.

### Task 4: Freeze UI

**Files:** `src/components/screens/BoardScreen.svelte`, `PreQuestionScreen.svelte`, `QuestionScreen.svelte`, `ScoringScreen.svelte`, `src/styles/global.css`

- [ ] **Scoreboard:** below each team's score, show `freezeStatus` as `❄️ {count} من {threshold}`, `❄️ تم التجميد` or `❄️ لا أسئلة متبقية`. Hide it when the bonus is off.
- [ ] **Frozen tiles:** show `❄️` after the value, with `aria-label` "{points} مجمّد".
- [ ] **Board notice** when `lastRecord.frozeQuestionId` is set: `❄️ {winner} جمّد سؤال {category} · {points} لفريق {owner}`.
- [ ] **Frozen-question notice** on the pre-question, question and scoring screens when the active tile is frozen: `❄️ سؤال مجمّد: لا يحصل {owner} على نقاط إن أجاب صحيحًا`.
- [ ] Run `npm run check` → 0 errors.
- [ ] **Browser:** on the `127.0.0.1` tab (separate storage), use DevTools to seed history to 2 rebounds. Confirm a 3rd rebound → ❄️ lands. Use Risk on the frozen tile, answer correctly → 0. Correct to "لا أحد" → the ❄️ disappears. Checkpoint.

### Task 5: Docs and verification

- [ ] **README:** add a "Freeze bonus" section after Special powers and a line in "at a glance".
- [ ] **Local notes:** add a line to the `AGENTS.md` developer reference and a `memory.md` entry.
- [ ] Run `npm test`, `npm run check` and `npm run build` → all pass.
- [ ] **Fresh reviewer** on the whole change, with the Review Focus above.
