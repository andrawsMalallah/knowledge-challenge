# Session log

A short record of what each working session changed, so the next session (or another AI tool) can continue from the latest state. Newest first.

## 2026-12-20: code cleanup (no behavior change) and Vite security fix

Work is on branch `claude/project-cleanup-features-5fcb6b` (worktree). **Nothing is committed yet.** Plan: `docs/superpowers/plans/2026-12-20-cleanup-refactor.md`. The question and category tables in `database/` were not touched.

**User decisions:** the game's behavior must stay exactly the same; fix unclear programming names (not question text); new features come after the cleanup. `AGENTS.md` and this file are **kept and updated, not deleted**. The README also carries the contributor rules from `AGENTS.md`.

**What changed:**
- `App.svelte` is down to about 80 lines. State and logic live in `src/app/` (rune classes: `AppState` plus setup, preparation, saved data, updates, tab ownership, game actions, admin route, board scroll and timer loop). Layout pieces are in `src/components/layout/`.
- Components are grouped into `ui/`, `category/`, `game/`, `admin/`, `layout/` and `screens/`. All question screens share `game/QuestionCard.svelte`; shared read-only helpers are in `src/engine/sessionQueries.ts`.
- Shared constants are in `src/config/gameConfig.ts`. `global.css` is readable again, with 8 `--color-*` tokens.
- Dead fields removed: `pendingOutcome`, `savePreparation`, `selectTiebreakers`. Fields old saves still need are kept with comments.
- Names and comments improved across the engine, services and components; long validators split into named steps (same order). One download helper: `src/services/download.ts`.
- Tests moved to `tests/` and run with `npm test` (63 tests).
- Vite updated from 6.4.5 to `^6.4.6` to fix a critical advisory (GHSA-p4f5-76q4-ffq7). It matters here because `npm run dev` binds to `0.0.0.0`. `npm audit` now reports 0 vulnerabilities.

**How behavior was verified:** old and new builds ran side by side in the browser with a seeded `Math.random`; 40 DOM snapshots and 22 text hashes were identical. Differential runs of old vs new engine, validator, assignment, question-file parser and backup code found 0 differences. Compiled `dist/data`, `_headers` and the JS bundle hash match the pre-cleanup build.

**Open notes:**
- `TieQuestionScreen`'s steal-timer label looks unreachable (active power is cleared before tiebreakers). It was kept on purpose; removing it is a separate decision.
- Minor: `CategoryCount` and `QuestionHistoryModalHandle` are exported but used only in their own files.
- Not verified: admin downloads/uploads and backup/history downloads by clicking through the UI, offline/update flow, real Android/iOS devices, deployment.

**Next:** the user will review, then ask for a commit. New features come after that.

## 2026-12-08: question bank expansion, 20 → 30 per tier

**Decision (user-approved):** grow every subcategory from 20 to 30 questions per tier (60 → 90), working in subcategory ID order, two subcategories per round, with a review after each round. New questions copy each pool's existing level split, and no new fact may repeat a fact already asked anywhere in the bank (other subcategories and tiebreakers included). `AGENTS.md` records the new rule.

**Progress:**

| Subcategory IDs | Status | New question IDs |
|---|---|---|
| 1 (`mixed`), 2 (`players`) | Done (90 each) | 15534–15593 |
| 3 (`clubs`), 4 (`competitions`) | Done (90 each) | 15594–15653 |
| 5 (`national-teams`), 6 (`coaches`) | Done (90 each) | 15654–15713 |
| 7 (`history-and-legends`), 8 (`rules`) | Done (90 each) | 15714–15773 |
| 9 (`stadiums`), 10 (`transfers`), 11 (`records-and-statistics`), 12 (`guess-player-career`) | Done (90 each) | 15774–15893 |
| 13–18 (`guess-player-statistics`, `guess-club-players`, `guess-national-team-players`, `guess-coach-career`, `guess-team-achievements`, `basketball`) | Done (90 each) | 15894–16073 |
| 19–24 (`tennis`, `wrestling`, `formula-one`, `olympics`, `esports`, `athletes`) | Done (90 each) | 16074–16253 |
| 25–30 (`mixed-movies`, `box-office-hits`, `disney-and-pixar`, `superhero-movies`, `oscar-winning-movies`, `actors`) | Done (90 each) | 16254–16433 |
| 31–36 (`directors`, `international-tv-series`, `netflix-originals`, `characters`, `guess-actor-roles`, `guess-movie-plot`) | Done (90 each) | 16434–16613 |
| 37–42 (`guess-series-plot`, `guess-movie-quote`, `guess-series-quote`, `guess-movie-characters`, `guess-series-characters`, `harry-potter`) | Done (90 each) | 16614–16793 |
| 43–48 (`the-lord-of-the-rings`, `star-wars`, `the-godfather`, `the-dark-knight-trilogy`, `fast-furious`, `mission-impossible`) | Done (90 each) | 16794–16973 |
| 49–54 (`avatar`, `titanic`, `interstellar`, `inception`, `the-matrix`, `john-wick`) | Done (90 each) | 16974–17153 |
| 55–60 (`pirates-of-the-caribbean`, `breaking-bad`, `better-call-saul`, `game-of-thrones`, `house-of-the-dragon`, `friends`) | Done (90 each) | 17154–17333 |
| 61–66 (`the-office`, `prison-break`, `lost`, `the-walking-dead`, `stranger-things`, `the-big-bang-theory`) | Done (90 each) | 17334–17513 |
| 67–72 (`sherlock`, `peaky-blinders`, `the-boys`, `suits`, `the-last-of-us`, `dexter`) | Done (90 each) | 17514–17693 |
| 73–78 (`vikings`, `the-sopranos`, `how-i-met-your-mother`, `naruto`, `one-piece`, `dragon-ball`) | Done (90 each) | 17694–17873 |
| 79–84 (`attack-on-titan`, `death-note`, `demon-slayer`, `jujutsu-kaisen`, `hunter-hunter`, `bleach`) | Done (90 each) | 17874–18053 |
| 85–90 (`fullmetal-alchemist`, `tokyo-ghoul`, `detective-conan`, `pokemon`, `yu-gi-oh`, `captain-tsubasa`) | Done (90 each) | 18054–18233 |
| 91–96 (`digimon`, `code-geass`, `steins-gate`, `studio-ghibli-movies`, `mixed-anime-movies`, `tom-and-jerry`) | Done (90 each) | 18234–18413 |
| 97–102 (`spongebob-squarepants`, `the-simpsons`, `looney-tunes`, `avatar-the-last-airbender`, `rick-and-morty`, `family-guy`) | Done (90 each) | 18414–18593 |
| 103–108 (`mixed-anime`, `mixed-cartoons`, `anime-characters`, `cartoon-characters`, `anime-and-cartoon-villains`, `anime-powers`) | Done (90 each) | 18594–18773 |
| 109–114 (`anime-battles`, `guess-anime-character-description`, `guess-anime-character`, `mixed-games`, `villains`, `weapons-and-tools`) | Done (90 each) | 18774–18953 |
| 115–120 (`guess-character-description`, `guess-game-description`, `guess-game-characters`, `historical-figures`, `world-changing-events`, `ancient-civilizations`) | Done (90 each) | 18954–19133 |
| 121–126 (`historical-mysteries-and-discoveries`, `countries-and-capitals`, `borders-and-neighbors`, `area-and-population`, `currencies`, `locations-and-continents`) | Done (90 each) | 19134–19313 |
| 127–132 (`guess-country-description`, `mixed-science`, `natural-phenomena`, `animal-world`, `solar-system`, `stars-and-galaxies`) | Done (90 each) | 19314–19493 |
| 133–138 (`space-exploration`, `english-language-songs`, `international-singers-and-bands`, `musical-instruments`, `paintings-and-artists`, `guess-dish-ingredients`) | Done (90 each) | 19494–19673 |
| 139–144 (`international-dishes`, `logic-and-deduction`, `mystery-puzzles`, `wordplay`, `guess-word-definition`, `unscramble-letters`) | Done (90 each) | 19674–19853 |
| 145–150 (`complete-word`, `complete-proverb`, `what-am-i`, `common-link`, `odd-one-out`, `general-true-or-false`) | Done (90 each) | 19854–20033 |
| 151–162 (`complete-fact` through `mixed-culture`) | Done (90 each) | 20034–20393 |
| 163–174 (`world-mythology` through `guess-national-team`) | Done (90 each) | 20394–20753 |
| 175–186 (`guess-country` through `inventions-and-inventors`) | Done (90 each) | 20754–21113 |
| 187–198 (`verified-strange-facts` through `movies-and-tv`) | Done (90 each) | 21114–21473 |
| 199–207 (`anime` through `guess-common-teammate`, except 201; 202 does not exist) | Done (90 each) | 21474–21683 |
| 201 (`guess-english-song-lyrics`) | Done (90); excerpts imported by the user from their own song file with a one-off script (since removed) | 21714–21743 |
| 208 (`guess-title-from-location`) | Done (90) | 21684–21713 |

**Overlap rules learned so far:** the emoji subcategories (category 24, «خمن من الإيموجي») encode many nicknames as pictures (for example ⚫⭐ for Ghana's «النجوم السوداء»), and the guess-the-player and guess-the-coach career subcategories (IDs 12 and 16) already mention most recent player and coach titles. Check both before writing football questions. Also already covered: World Cup Golden Ball winners (subcategory 2), most World Cup, Euro, Asian Cup and European Cup winners and upsets (subcategories 4 and 5), coaches' title wins (subcategory 6), and number-guess records (subcategory 191). For "guess the team from its players" questions, ask which team *took part* rather than repeating the result that another question already asks.

**How a batch is added:** a Node script appends rows to `database/questions.json` with the next free IDs. Before writing, it checks the batch against the bank for the same question text, or the same answer with heavily overlapping wording. Then run `npm run generate:guide`, the guide `--check`, `node scripts/validate-bank.mjs --check-only` and the database tests. The bank already covers most well-known facts, so expect to replace a large share of a first draft.

**Environment note:** the default `node` on PATH is v12.18.3, which cannot run the project's scripts. Node 24.23.0 is installed through Herd's nvm (`nvm use 24.23.0`, or call `%USERPROFILE%\.config\herd\bin\nvm\v24.23.0\node.exe` directly).

**Not yet done:** nothing is committed.
