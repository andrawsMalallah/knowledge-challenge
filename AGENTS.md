# Project instructions

## Purpose and stack

Knowledge Challenge is an Arabic, right-to-left trivia game for two teams sharing
one host-controlled device. It is a static, installable PWA built with Svelte 5,
TypeScript and Vite, using native ES modules. It is plain Svelte, not SvelteKit.
There is no application backend, database server or player account system.

Use Node.js 24 or newer; `.node-version` pins 24.19.0. Use npm and the existing
`package-lock.json`. Work with Windows-compatible commands and UTF-8 files.
Read `README.md` for detailed gameplay, content and deployment documentation,
the project structure and the same rules written for human contributors. Keep
this file and the README's "Rules for contributors and AI assistants" in step.

## Working agreement

- Read this file and root `memory.md`/`MEMORY.md` if present before work. If the
  session log is missing, suggest creating it; do not invent previous decisions.
- Before feature edits or ambiguous changes, ask focused questions with options
  and a recommendation. For large or multi-file changes, propose a short plan
  and wait for approval. A clear request to create this document authorizes it.
- Keep changes within the requested scope and existing patterns. Ask before
  adding packages, changing architecture or introducing backend services.
- Never commit, push, create a pull/merge request, force-push, rebase or amend
  published commits without explicit authorization for that action.
- Never delete files, bulk-overwrite files or perform destructive cleanup without
  confirmation. Never edit or delete `.env` without showing the proposed change
  and obtaining approval. Do not print secrets or environment-file contents.
- CI is currently absent. Before any requested push, check the remote and CI
  again. If CI is absent, offer setup and wait for the user's decision; obtain
  approval before writing workflows. A prior session's exception is not approval
  for a new session. Explain dashboard steps required to enforce blocking checks.
- Finish with changed files and reasons, executed checks and limitations, and
  specific manual checks for behavior changes. Explain a bug's root cause in
  one or two sentences. After significant work, remind the user to update the
  session log; update this document when architecture or conventions change.

## Code map and conventions

- `src/App.svelte` (about 80 lines): creates the controllers in `src/app/` in a
  fixed order (their effects run in that order; keep it) and renders
  `components/layout/`. The app layer owns all state and persistence.
- `src/app/`: Svelte rune classes. `appState.svelte.ts` holds shared state
  (game, screen, busy/error, dialogs) and the save helpers (`persist`,
  `persistAndMarkUsed`, `retrySave`, `requestConfirmation`). Controllers
  receive it: setup, preparation, saved data/backups, updates, tab ownership,
  game actions, admin route, board scroll and the timer loop.
- `src/components/screens/`: one presentational component per game screen.
  They never save or change the session; they report actions via callbacks.
- `src/components/` subfolders: `ui/` (buttons, toggles, radio settings,
  confirmation dialog), `game/` (`QuestionCard` wrapper used by all question
  screens, answer, outcomes, timer, shootout scoreboard, history dialog),
  `category/` (setup tree and search), `layout/` (navbar, read-only overlay,
  `ScreenRouter`), `admin/` (login and bank panel).
- `src/engine/`: assignment, rules/scoring, lifelines, lifecycle, timers,
  corrections and tiebreaker transitions, plus `sessionQueries.ts` for shared
  read-only session helpers. Keep game rules here, not in view components.
- `src/config/gameConfig.ts`: shared constants (team IDs, palette and default
  names/colours, Gift/Steal points, timer intervals, file-size limits). Put a
  value here when more than one module uses it; single-module limits stay as a
  named constant in their own file. Never inline these numbers again.
- `src/services/`: content loading/validation, preparation, IndexedDB storage,
  preferences, backups, history, tab ownership, updates, downloads
  (`download.ts`) and GitHub publishing. Display numbers with `formatNumber`
  from `src/services/formatting.ts`.
- `src/types/`: shared TypeScript contracts. Strict checking includes unused
  locals/parameters. Shared `.mjs` modules use adjacent `.d.mts` declarations.
- `src/styles/global.css`: shared styles in readable, sectioned rules (never
  minified); colours used in several places are `--color-*` custom properties
  in `:root`. Component-specific styles may live in Svelte style blocks. Reuse
  existing components and classes before adding new ones. Use descriptive
  names (no one- or two-letter identifiers), typed interfaces and comments
  explaining intent.
- `tests/`: Node test runner files (`npm test`); `tests/support/` holds the
  hook that resolves extensionless TypeScript imports from `src/`.
- Preserve Arabic/RTL presentation, readable errors, labels, keyboard focus and
  accessible dialogs. Avoid injecting untrusted HTML. Keep user-facing text free
  of internal implementation detail.

## Content source and generation

- The authoritative tables are `database/categories.json`,
  `database/subcategories.json` and `database/questions.json`, each a JSON array.
  Categories have subcategories; questions reference subcategory IDs. Tiebreakers
  have `subcategory_id: null`. Numeric IDs are positive safe integers; question
  IDs are globally unique. Preserve existing IDs and stable English slugs.
- `scripts/database.mjs` validates relationships and compiles runtime catalogs
  and pools. `src/services/contentSchema.mjs` shares parsing rules between build
  and browser; keep compiler, browser and admin validation consistent.
- Current source questions must use `format: "text"`, `image_path: null` and
  `audio_path: null`; `image_alt` must be omitted or null. Reserved media folders
  do not enable media support. Preserve legacy frozen-save image compatibility.
  Tiebreakers remain text only.
- Question sentences are Arabic. Write all real people (actors, singers,
  directors, athletes, scientists) and all fictional characters, places and
  organizations in Arabic script, using the transliteration fans recognize.
  Keep titles of films, series, songs, albums, games and anime, plus band names,
  brands, platforms, products, acronyms and well-known in-game item names, in
  English, wrapped in «» inside sentences. Football players/clubs, countries and
  cities use Arabic. Only Arabic and Latin letters pass validation (write «باي»,
  not the Greek symbol). Structural validation does not fact-check answers or
  establish semantic uniqueness.
- Language scope: film and TV content everywhere (subcategories, emoji, charades,
  tiebreakers) uses only well-known English-language productions; anime
  subcategories are the only exception and keep Japanese anime. Music content
  uses only English-language songs and artists.
- Editorial scope: `mixed-movies` covers American films, including Hollywood
  co-productions. `international-tv-series` covers American series and American
  co-productions, with only these approved non-American exceptions: Sherlock and
  Peaky Blinders. Judge production origin rather than director/actor
  nationality, filming location or story setting. Preserve these subcategories'
  existing names, slugs and balanced point/difficulty pools.
- Subcategory IDs 26, 66, 70 and 72 were reassigned (December 2026) from
  non-English titles to `box-office-hits`, `the-big-bang-theory`, `suits` and
  `dexter`; used-question history for the old slugs no longer applies. IDs 192
  and 193 («حرف البداية: عربي / إنجليزي») hold general first-letter questions,
  not culture-specific ones.
- Difficulty: 200 uses levels 1–2, 400 uses 2–3 and 600 uses 3–4, judged by how
  many target players would know the answer (about 70%+, 30–50% and 10–25%).
  Each subcategory holds 30 questions per tier (raised from 20 in December
  2026; every subcategory reached 90). New questions copy the pool's existing level split, and every level
  used in a tier has at least 4 questions so same-level pairs remain available.
  New facts must not repeat a fact already asked elsewhere in the bank. Tiebreakers are
  levels 4–5, harder than a normal 600, with distinct answers across the pool.
  Avoid coin-flip true/false (require a correction or detail), answers inside the
  question, emoji hints that name the answer, and exact numbers without a stated
  acceptance range.
- `database/QUESTION_BANK_GUIDE.md` is generated from all three tables. Use
  `npm run generate:guide` after content changes and then check freshness.
  Change shared rendering in `src/services/questionGuide.mjs` and
  `questionGuideTemplate.mjs`, rather than hand-editing generated inventory.
  Admin uploads regenerate the guide; no manual guide upload is required.
- `vite.config.ts` calls `preparePublic()` for development/build and watches the
  source tables/assets. `.generated/public/` contains compiled data and copied
  assets; never edit it or `dist/` directly. Pools above 1,000 questions are
  chunked. Selected pools are fully loaded for balanced random assignment.
- `public/` holds headers, service worker, manifest and fonts. `storage/` holds
  icons and reserved question media. Preserve the installation manifest.
- Do not commit dependencies, build output, generated validation reports,
  browser artifacts, local backups, logs, private exports or environment files.

## Behavior and persistence contracts

- Setup selects 4, 6 or 8 subcategories. Each supplies six normal questions:
  a matched-difficulty pair at each of 200, 400 and 600 points. Allowed difficulty
  levels are respectively 1/2, 2/3 and 3/4. Do not relabel incompatible content
  to make it playable. Empty valid tables need not be playable.
- Regular turns alternate. The host reveals answers and explicitly confirms
  scoring. Preserve Risk, Gift and Steal rules in the engine. Negative scores
  are allowed. Timers are 60 seconds followed by a 15-second opponent chance.
  With Steal, a correct stealing team earns the tile value; if it fails and the
  original team answers correctly, award the original team the tile value plus
  200 points. Neither answering correctly awards no points. Apply this equally
  to both teams and to score corrections.
- New tiebreakers allocate 1–5 attempts per team, distinct questions and a random
  persisted starter. Only the assigned team answers, with 60 seconds and no
  lifelines or regular-point changes. Resolve early when mathematically decided;
  equal totals at the cap are a draw. Preserve older saved-game compatibility.
- IndexedDB stores the active match, preparation, used-question history and
  legacy media. localStorage holds setup preferences. Questions in saves are
  frozen; new bank contents must not mutate an existing match.
- Save transitions before advancing. Failed saves block further play and offer
  retry. Mark questions used when displayed, not merely assigned. History cycles
  reset only the exhausted subcategory/point pool.
- Pause timers on backgrounding, navigation, refresh recovery and confirmations;
  recovery must not consume background wall-clock time.
- `tabControl.ts` uses Web Locks and BroadcastChannel for one writable tab.
  Never bypass ownership checks or release control before a paused checkpoint
  saves. Unsupported browsers stay unable to edit games.
- Version-2 ZIP backups include history; version-1 imports remain supported and
  preserve destination history. Retain archive/path/media validation and atomic
  import behavior. Do not clear real browser data while testing without approval.

## Admin, security and offline behavior

- Routes `#/admin/login` and `#/admin` use a GitHub token held in application
  memory. Never persist, log, echo or embed it. GitHub permissions authorize
  repository writes; the static route is not a server authentication boundary.
- `src/services/admin.ts` targets `andrawsMalallah/knowledge-challenge`, branch
  `main`. Publishing validates tables, checks the loaded head, commits changed
  JSON plus the derived guide, and updates the ref with `force: false`.
  Preserve the warning dialog, stale-head rejection and readable Arabic errors.
  Do not exercise live publishing without explicit authorization.
- Preserve `public/_headers` security/cache policy, including the restricted
  GitHub API connection allowance. Ask before weakening security controls.
- Production builds version the service-worker cache using generated assets and
  content bytes. Updates are offered on Home, not during play. Dev mode does not
  register the worker. Use production preview for offline/update verification.
- Deploy only `dist/` at the domain root over HTTPS. Hosts that ignore `_headers`
  require equivalent host configuration. Browser saves belong to the exact
  origin. Local builds do not prove deployment or mobile-device acceptance.

## Commands and verification

```powershell
npm ci
npm run dev
npm run validate:bank
npm run generate:guide
npm run generate:guide:check
npm run check
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
git diff --check
```

`validate:bank` writes ignored `docs/QUESTION_BANK_VALIDATION.json`; use
`node scripts/validate-bank.mjs --check-only` for validation without that write.
`generate:guide:check` validates tables and checks freshness without writing.
`build` validates the bank, runs Svelte/TypeScript checks, then builds with Vite;
it does not run `npm test` or check guide freshness automatically. There is no
lint or formatter script and no full gameplay (browser) test suite.
`npm run dev` binds to `0.0.0.0`, so the dev server is reachable on the local
network: keep Vite at a patched version (currently `^6.4.6`) and re-run
`npm audit` after dependency changes.

For behavior changes, add/update relevant tests and run affected checks before
claiming completion. Run `npm audit` after approved dependency changes and report
findings. Keep browser tooling local unless CI inclusion is explicitly approved.
For gameplay/storage/PWA edits, manually check affected flows in production
preview: match setup/scoring, timers and correction, shootout, refresh recovery,
backup import/export, second-tab takeover, offline refresh and update acceptance.
Include narrow-screen and intended Android/iOS checks when relevant; clearly
distinguish executed local verification from unverified devices/deployments.
