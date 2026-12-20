# Behavior-Preserving Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganize and simplify the Knowledge Challenge codebase (App.svelte, CSS, constants, dead fields, duplicated markup, folder layout, docs) with **zero change in game behavior**.

**Architecture:** Move code verbatim first, simplify second. `App.svelte` becomes a thin shell; its logic moves into rune-based controller modules (`src/app/*.svelte.ts`) that share one `AppContext`. Magic numbers go to one config module, repeated markup to shared components, CSS is reformatted without reordering rules.

**Tech Stack:** Svelte 5 (runes), TypeScript, Vite 6, Node 24 built-in test runner. No new packages.

**Spec:** the user's request of 2026-12-20 (items 1–8 + "behavior must stay exactly the same"); project rules in `AGENTS.md` (until Task 10 retires it).

## Global Constraints

- Game behavior, saved-game format, backup format (v1 import, v2 export), service-worker cache logic and every Arabic user-facing string stay **byte-identical**. Strings move, they are never reworded.
- Old saved games and backups must still load (legacy phase `'tiebreaker'`, `format` missing on old ties, `explanation`, `image` fields, `history`).
- No new npm/composer packages. No backend. Keep `public/_headers`, `manifest.webmanifest`, `sw.js` behavior.
- Node: the default `node` is v12. Use Node 24: `& "$env:USERPROFILE\.config\herd\bin\nvm\v24.23.0\node.exe"` (put it first on PATH for the session).
- **No git commits, pushes or branch changes unless the user asks.** "Checkpoint" below means: run the gate commands, then report; the user decides about committing.
- Never delete files without the confirmation gate in Task 10. Never touch `.env`, `.generated/`, `dist/`, `database/*.json`.
- Code style from the user: descriptive names (no 1–2 letter names), comments explain *why*, no commented-out code, one statement per line (the current one-line-per-handler style is part of what is being cleaned).

## Gate (run after every task)

```powershell
npm run check
node --test scripts/database.test.mjs scripts/question-history.test.mjs scripts/admin.test.ts scripts/scoring.test.ts scripts/assignment.test.ts
npm run build
git diff --check
```
Expected: 0 svelte-check errors, all tests pass, build succeeds. (After Task 1 the test command becomes `npm test`.)

## Review Focus

1. A saved game created **before** the refactor (any phase: board, question mid-timer, tie-ready) loads and resumes after it. Pin: legacy-fixture tests (Task 0) + manual resume check.
2. Timer never restarts or double-ticks when state changes (single stable interval, `lastTick` reset rules). Pin: manual 60→15 s walkthrough after Task 6.
3. Failed save blocks play and Retry works (`pendingSave` path). Pin: manual check by making `saveSession` throw in devtools.
4. Second tab becomes read-only; takeover releases only after a paused checkpoint saves.
5. CSS cascade: reformat must not reorder/merge rules. Pin: built CSS identical to baseline (Task 2).

## Dependencies between tasks

Order is deliberate: 0 safety net → 1 test layout → 2 CSS format → 3 constants → 4 dead fields → 5 folders → 6 shared markup → 7 CSS tokens → 8 App split → 9 readability pass → 10 docs/cleanup → 11 final verification. Each task leaves the app working.

---

### Task 0: Safety net and baselines

**Files:**
- Create: `scripts/sessionValidation.test.ts`
- Create (outside repo): `C:\Users\ndc\AppData\Local\Temp\claude\s\097463569992\scratchpad\baseline\` (baseline artifacts)

**Interfaces:**
- Produces: legacy-session fixtures used by Task 4; baseline `dist` CSS and bank validation output used by Tasks 2, 7, 11.

- [ ] **Step 1:** On the untouched tree run the Gate; record results. Everything must pass before any edit — if not, stop and report.
- [ ] **Step 2:** Run `npm run build`; copy `dist/assets/*.css` to `baseline/index.css` and record `node scripts/validate-bank.mjs --check-only` output to `baseline/bank.txt`.
- [ ] **Step 3: Write tests** in `scripts/sessionValidation.test.ts` (node:test, same import style as `scripts/scoring.test.ts`) for `validateSession` from `src/services/sessionValidation.ts`:
  - `accepts a minimal board-phase session` (build via `createTieState`/helpers used in `scripts/scoring.test.ts`),
  - `accepts legacy phase "tiebreaker"`,
  - `accepts a session carrying pendingOutcome and explanation fields` (pins Task 4 compat),
  - `accepts a tie state without format (sudden-death era)`,
  - `rejects tieLimit 6`, `rejects unknown phase`, `rejects duplicate history questionId`.
- [ ] **Step 4:** Run `node --test scripts/sessionValidation.test.ts` → PASS (these describe current behavior; failures mean the fixture is wrong, not the code).
- [ ] **Step 5:** `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` and play the **golden walkthrough** once on the baseline, noting the observable result of each step: new game (6 subcategories) → pick tile → Steal / Risk / Gift each once → reveal → score → correction → refresh mid-timer (timer paused on return) → export backup → import → tiebreaker shootout → result → second tab read-only. Save notes to `baseline/walkthrough.md`; this list is reused in Task 11.

### Task 1: Test layout and `npm test`

**Files:**
- Move (`git mv`): `scripts/*.test.*` → `tests/`
- Modify: `package.json` (add `"test": "node --test tests/"`), test imports (`../src/...` stays valid from `tests/`; `./database.mjs` → `../scripts/database.mjs`)

- [ ] **Step 1:** Move the six test files plus `sessionValidation.test.ts`; fix relative imports.
- [ ] **Step 2:** `npm test` → all PASS, same test count as Gate before the move.
- [ ] **Step 3:** Update the Gate to `npm test`. Confirm `tsconfig.json` `include` still covers `tests/` (svelte-check passes).

### Task 2: Reformat `global.css` (no rule changes)

**Files:**
- Modify: `src/styles/global.css`
- Create: `src/styles/` section files only if import order equals the original rule order (see Step 2)

- [ ] **Step 1:** Reformat to one declaration per line, one selector per rule, **preserving rule order exactly** (use `npx --no-install` nothing new; a throwaway script in scratchpad that splits on `}` is enough).
- [ ] **Step 2:** Add section comment headers (fonts, base, layout, scoreboard, board, question, power, setup/category, modals, admin, responsive) placed where the original rules already sit. Splitting into multiple files is allowed only as `@import`s in the original order from `src/main.ts`/`global.css`.
- [ ] **Step 3: Verify:** `npm run build`; `dist/assets/*.css` must be **byte-identical** to `baseline/index.css` (`fc /b`). Any difference → a rule was reordered/changed; fix it.
- [ ] **Step 4:** Gate.

### Task 3: One home for hard-coded values

**Files:**
- Create: `src/config/gameConfig.ts`
- Modify: `src/engine/timer.ts`, `src/engine/rules.ts`, `src/engine/lifelines.ts`, `src/components/TimerRing.svelte`, `src/services/sessionValidation.ts`, `src/App.svelte` (palette, default names, 200/250/1000/15000 ms values), `src/components/screens/{BoardScreen,SetupScreen}.svelte`, `src/components/AdminPanel.svelte` (1000 ms revoke delay)

**Interfaces:**
- Produces `src/config/gameConfig.ts` exports (values copied verbatim from today's code):
  - `TEAM_IDS: readonly ['A','B']`
  - `TEAM_PALETTE: readonly string[]` = `['#2563EB','#DC2626','#16A34A','#FACC15','#9333EA']`, `LIGHT_TEAM_COLOR = '#FACC15'`
  - `DEFAULT_TEAM_NAMES: Record<TeamId,string>` = `{A:'فريق التحدي',B:'فريق المعرفة'}`, `DEFAULT_TIE_LIMIT = 5`, `DEFAULT_CATEGORY_COUNT = 6`
  - `GIFT_PROVISIONAL_POINTS = 200`, `GIFT_OWNER_REWARD = 1200`, `STEAL_RECOVERY_BONUS = 200`
  - `TIMER_TICK_INTERVAL_MS = 200`, `TIMER_CHECKPOINT_INTERVAL_MS = 1000`, `BOARD_SCROLL_SAVE_DELAY_MS = 250`, `SERVICE_WORKER_READY_TIMEOUT_MS = 15000`, `OBJECT_URL_REVOKE_DELAY_MS = 1000`, `MAX_HISTORY_FILE_BYTES = 32*1024*1024`
  - `PRIMARY_MS`/`STEAL_MS` stay exported from `src/engine/timer.ts` (single source); `TimerRing` and `sessionValidation` import them instead of literals `60000`/`15000`.
- Keep `tiers`/`allowedDifficulty` in `rules.ts` (engine owns rules). `.mjs` build modules keep their own copies (browser/build parity rule in AGENTS.md) — add a comment pointing at `rules.ts`.

- [ ] **Step 1:** `grep` for each literal above to confirm the full list; add any extra found.
- [ ] **Step 2:** Add a test `tests/config.test.ts`: `PRIMARY_MS===60000`, `STEAL_MS===15000`, `GIFT_PROVISIONAL_POINTS===200`, `GIFT_OWNER_REWARD===1200`, `STEAL_RECOVERY_BONUS===200`. Run → PASS.
- [ ] **Step 3:** Replace literals with the constants. `scoreDelta`/`additionalDelta` results must not change: `tests/scoring.test.ts` stays green untouched.
- [ ] **Step 4:** Gate.

### Task 4: Remove dead legacy fields

**Files:**
- Modify: `src/types/game.ts`, `src/engine/correction.ts:31`, plus anything the audit proves unused.

- [ ] **Step 1: Audit** with `grep` + `npm run check`: for each of `Session.pendingOutcome`, `Category.image/questionFile/isPlayable` (still used by `assignment.ts`, catalog, `BoardScreen` — likely **keep**), `Question.explanation` (still validated for old saves — **keep validation**, drop only if never rendered), classify as *dead* (never read, never written for a reason) or *compat* (needed for old saves). Write the table into the final report.
- [ ] **Step 2:** Remove only *dead* ones. Known: `pendingOutcome` (type + `pendingOutcome: undefined` in `correction.ts`; validation never checks it, so old saves carrying it still load — pinned by Task 0 test).
- [ ] **Step 3:** `npm test` (sessionValidation compat tests still PASS) + Gate. Anything marked *compat* stays and gets a one-line comment saying which old save format needs it.

### Task 5: Folder structure

**Files:**
- Move (`git mv`) and fix imports:
  - `src/components/ui/`: `ActionButton`, `ConfirmationModal`, `PreferenceToggle`, `NumberRadioSetting`, `BackupIconButton`
  - `src/components/category/`: `CategoryBranch`, `CategoryLeaf`, `CategoryPicker`
  - `src/components/game/`: `AnswerReveal`, `OutcomeChoices`, `QuestionMedia`, `QuestionTeams`, `ShootoutScoreboard`, `TimerRing`, `QuestionHistoryModal`
  - `src/components/admin/`: `AdminLogin`, `AdminPanel`
  - `src/components/screens/` unchanged
- Create: `src/config/` (Task 3), `src/app/` (Task 8)

- [ ] **Step 1:** Do the moves in one pass; update every import (`grep -rn "components/"`, `from '\.\./`).
- [ ] **Step 2:** Gate (svelte-check catches any missed import). Confirm `vite.config.ts` watchers do not reference moved paths.

### Task 6: Remove duplicated screen markup

**Files:**
- Create: `src/components/game/TeamScoreCard.svelte`, `src/components/game/QuestionCard.svelte`, `src/components/game/ScreenActions.svelte` (only if Step 1 shows ≥3 uses), `src/engine/tiebreakerView.ts`
- Modify: all `src/components/screens/*.svelte`

**Interfaces:**
- `TeamScoreCard` props: `{ team: Team; }` renders exactly the markup of today's `.team` block (`style:--team-color`, name span, `formatNumber(score)` strong). Used by `BoardScreen` and any other screen with the same block.
- `QuestionCard` props: `{ eyebrow: string; title?: string; extraClass?: string; children: Snippet }` → `<section class="card question {extraClass}"><span class="eyebrow">…`; keeps heading level/order of each screen.
- `src/engine/tiebreakerView.ts`: `canCorrectTiebreaker(game: Session, mode: 'ready'|'result'): boolean` — the two existing formulas (ready: `!tie.pending && correctionEligible!==false && confirmed.length>0`; result: `!!tie && !!confirmed.length && correctionEligible!==false && !earlyDraw`) kept as two named cases; `categoryNameOf(game: Session, categoryId: string): string | undefined`.
- Replace `['A','B'] as owner` + `as TeamId` casts with `TEAM_IDS` (typed), in `BoardScreen`, `ResultScreen`.

- [ ] **Step 1:** List every repeated block (scoreboard, eyebrow+h1 shell, `categoryName` derive, tie-correction condition, optional-media block) across the 13 screens; extract only blocks used ≥2 times.
- [ ] **Step 2:** Test `tests/tiebreakerView.test.ts`: both `canCorrectTiebreaker` modes for (pending, not eligible, empty confirmed, earlyDraw) combinations → expected booleans derived from the formulas above. Run → FAIL, implement, → PASS.
- [ ] **Step 3:** Swap screens to the new components one screen at a time. **Rendered DOM must be identical**: for each touched screen, compare `browser_snapshot`/`outerHTML` (minus Svelte hash classes) before vs after in the same game state.
- [ ] **Step 4:** Gate. Do **not** change `TieQuestionScreen`'s `activePower==='steal'` timer label even though it looks dead there — report it instead (decide with the user).

### Task 7: CSS tokens for repeated colors/sizes

**Files:**
- Modify: `src/styles/global.css` (add `:root` custom properties for values repeated ≥3 times: background `#121316`, card `#1f1f23`, surface `#292a2d`, border `#303039`, accent `#f59e0b`, muted `#b0b0bb`, etc.)

- [ ] **Step 1:** Count color/size literals; define tokens in `:root` named by role (`--color-accent`, not `--c1`).
- [ ] **Step 2: Verify:** a scratchpad script substitutes every `var(--token)` with its `:root` literal in the built CSS and compares with `baseline/index.css` after minification — must match exactly (tokens are a pure rename).
- [ ] **Step 3:** Gate; visually spot-check Home, Board, Question, Result at 360 px and 1180 px.

### Task 8: Split `App.svelte` into controllers

**Files:**
- Create: `src/app/appContext.svelte.ts`, `src/app/adminRoute.svelte.ts`, `src/app/tabControl.svelte.ts` (name distinct from `services/tabControl.ts`), `src/app/setupController.svelte.ts`, `src/app/preparationController.svelte.ts`, `src/app/savedGameController.svelte.ts` (delete/backup export-import/history), `src/app/updateController.svelte.ts`, `src/app/gameActions.svelte.ts`, `src/app/timerLoop.svelte.ts`
- Create: `src/components/AppNavbar.svelte`, `src/components/ControlOverlay.svelte`, `src/components/ScreenRouter.svelte`
- Modify: `src/App.svelte` (target ≈ 60–100 lines: compose the above, no business logic)

**Interfaces (all names fixed here):**
- `type Screen = 'home'|'setup'|'board'|'prequestion'|'question'|'scoring'|'correction'|'tie-intro'|'tie-ready'|'tie-question'|'tie-scoring'|'tie-correction'|'result'` exported from `appContext.svelte.ts`.
- `createAppContext(): AppContext` — owns reactive `game` (`$state.raw<Session|null>`), `pendingSave`, `screen`, `busy`, `error`, `confirmationPending`, `selectedOutcome`, `confirmationModal` ref; and methods `persist(next: Session): Promise<boolean>`, `persistUsed(next: Session, questionId: string): Promise<boolean>`, `requestConfirmation(options: ConfirmationOptions, onAccept?: () => void): Promise<boolean>`, `retrySave(): Promise<void>`, `clearGameState(): void`. Bodies are the **current** `persist`, `persistUsed`, `requestConfirmation`, `retrySave`, `clearGameState` moved unchanged.
- `createAdminRoute(): { route; token; snapshot; navigate(route: string): void; logout(): void; login(token: string, snapshot: AdminSnapshot): void }`.
- `createSetupController(context: AppContext): { …setup state getters/bindables; newSetup(); refreshCategories(); selectCategory(id); setCategoryCount(count); randomizeCategories(); clearSelectedCategories(); start() }` (includes the `saveSetupPreferences` effect and preference restore).
- `createPreparationController(context)`: `{ available; message; abort; completePreparation(next); continuePreparation(); cancelPreparation() }`.
- `createSavedGameController(context)`: `{ savedSummary; usedQuestionCount; usedQuestionIds; deleteSavedGame(); resetUsedQuestionHistory(); exportQuestionHistory(); importQuestionHistory(file); downloadBackup(); uploadBackup(event) }`.
- `createUpdateController(context, isHome: () => boolean): void` (registers the `trivia-update` effects; owns `applyUpdate`).
- `createGameActions(context)`: `choose, usePower, backToBoard, openQuestion, toggleTimer, reveal, selectOutcome, confirm, endGameEarly, undo, updateCorrection, finishCorrection, resume, goHome, resumePendingQuestion, pendingBoard, tieAction, openNextTieQuestion, tieExit, tieEnd, tieUndo, confirmTieOutcome, selectTieCorrection`.
- `createTimerLoop(context)`: registers the 200 ms interval, the `visibilitychange` pause handler and the board-scroll checkpoint effect. **One stable interval — must not depend on reactive reads in the effect body** (see Review Focus 2).
- Controllers call each other only through `AppContext` (no controller imports another controller).

- [ ] **Step 1: Pure move.** One controller per step, in this order: adminRoute → updateController → savedGameController → preparationController → setupController → tabControl → gameActions → timerLoop → shell components. After each: copy function bodies **verbatim** (only change: `game` → `context.game`, etc.; reformat to one statement per line), run Gate, run the relevant slice of the golden walkthrough (e.g. backup export/import after savedGameController).
- [ ] **Step 2:** Effects keep their original registration order and dependencies (Svelte effects run in declaration order); compare against `baseline/walkthrough.md` for the timer and takeover steps.
- [ ] **Step 3:** `App.svelte` ends ≤ ~100 lines; `grep -c "async function" src/App.svelte` → 0.
- [ ] **Step 4:** Full golden walkthrough on `npm run preview` (production, so service worker active) and compare with baseline notes: identical behavior and identical Arabic text on every screen.

### Task 9: Readability pass

**Files:** every file the audit lists; start with `src/services/sessionValidation.ts`, `src/services/contentSchema.mjs`, `src/engine/*.ts`, `src/services/{storage,backup,admin}.ts`, `src/components/admin/*.svelte`, `src/components/game/*.svelte`.

- [ ] **Step 1:** Per file: unfold one-line multi-statement code, give 1–2-letter names descriptive names (`q`, `t`, `r`, `v`), split condition chains >120 chars into named predicates, add *why* comments where non-obvious. **No logic edits.**
- [ ] **Step 2:** For a file with existing tests (`scoring`, `assignment`, `database`, `admin`, `question-history`, `sessionValidation`) run its test after each file; for a file without tests, write a characterization test first for any function whose structure (not just formatting) changes.
- [ ] **Step 3:** Gate after each file. Report any suspicious logic found (do not fix it in this task).

### Task 10: Documents

**Files:**
- Modify: `README.md` (rewrite sections below), `.gitignore` if needed
- Delete (**after explicit user confirmation, see Step 3**): `AGENTS.md`, `memory.md` (Windows shows it also as `MEMORY.md`; same file)

- [ ] **Step 1:** Update `README.md`: correct counts (read live totals from `node scripts/validate-bank.mjs --check-only`, not the stale "27 main categories / 191 subcategories"); one deploy section (merge "any static host" and "Cloudflare Pages"); regenerate the table of contents; new "Project structure" section describing `src/app`, `src/config`, `src/components/{ui,category,game,admin,screens}`, `tests/`; update commands (`npm test`).
- [ ] **Step 2:** `AGENTS.md` holds rules that exist nowhere else (Arabic/English naming policy, language scope, difficulty percentages, steal/shootout contracts, admin/security constraints). Move them into README sections ("Content rules", "Behavior contracts", "Security & admin") so nothing is lost; the generated `database/QUESTION_BANK_GUIDE.md` already covers the question-writing details, so link to it rather than copy.
- [ ] **Step 3: Confirmation gate.** Show the user the list of what will be deleted (`AGENTS.md`, `memory.md`) and wait for a yes. Then delete. Remove README mentions of both. (Note: deleting `memory.md` removes the session log your global rules ask for; confirm that is intended.)
- [ ] **Step 4:** `npm run generate:guide:check`; Gate.

### Task 11: Final verification

- [ ] **Step 1:** Run the complete Gate plus `npm run generate:guide:check`, `node scripts/validate-bank.mjs --check-only` (compare with `baseline/bank.txt`), `npm audit` (no new deps, so no new findings expected).
- [ ] **Step 2:** `npm run build`; built CSS equals Task 7's verified output; compare `dist` file list with baseline (only hashes differ).
- [ ] **Step 3:** Full golden walkthrough on production preview at 360 px and desktop, including offline refresh and update prompt on Home; compare to `baseline/walkthrough.md`.
- [ ] **Step 4:** Final report: changed files and why, checks executed, what was not verified (real Android/iOS devices, deployed origin), and the Task 4 audit table. Remind the user to decide on committing.

---

## Self-review notes

- Coverage: user items 1→Task 8, 2→Tasks 2 + 7, 3→Task 3, 4→Task 4, 5→Task 10, 6→Task 6, 7→Task 9, 8→Tasks 1 + 5 + 8.
- The 11 tasks are ordered so that import-path moves (5) and markup merges (6) happen before the big App split (8).
