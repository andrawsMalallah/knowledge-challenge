# Three-Page Setup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the long setup screen into three pages: ① settings → ② categories → ③ powers. The host fills them in order, then creates the game.

**Why (user, 2026-12-20):** the single setup page had become long and cramped. Categories and powers must be on separate pages.

**Architecture:** `SetupController` gains a `setupPage` state. `SetupScreen` becomes a thin shell: a step bar plus one of three page components. No game rules change; the draft logic in `engine/setupDraft.ts` stays as it is.

**Tech Stack:** Svelte 5, TypeScript, Node 24. Styles go in `src/styles/global.css` with the existing `--color-*` tokens, team colours and RTL layout.

## Global Constraints

- The pages, in order: `'settings' | 'categories' | 'powers'` (`SetupPage` type in `setupController.svelte.ts`).
- "New game" always opens on `settings`. Changing pages scrolls to the top.
- Going back never loses picks. Lowering the category count trims each team's own block, as today.
- Design: the dark theme, amber accent and team-colour framing match the board and the result buttons. No new packages.
- No commits until the user asks.

## The three pages

**Step bar (all pages):** `① الإعدادات ── ② التصنيفات ── ③ القوى الخاصة`.
- The current step is amber, and completed steps show ✓.
- The bar is the only step indicator. `DraftTurnBanner` loses its built-in step list and keeps only the team turn line and progress.

**① Settings** (`setup/SetupSettingsPage.svelte`)
- **Two team cards**, side by side on desktop and stacked on phones. Each card has the team name input plus its colour swatches, with a border in the team colour. The other team's colour stays disabled.
- **Match settings card:**
  - number of categories (4 / 6 / 8)
  - answer timer toggle
  - tiebreaker limit (1–5)
  - **freeze bonus threshold (3 / 4 / 5 / إيقاف)**, added when the freeze bonus is built (see its plan)
- The warning about too few tiebreaker questions appears here.
- **Buttons:** primary `التالي: اختيار التصنيفات` (disabled while the tiebreaker bank is too small) and secondary `الرئيسية`.

**② Categories** (`setup/SetupCategoriesPage.svelte`)
- The sticky turn banner shows the category turn.
- The toolbar has `اختر {n} تصنيفات`, a `اختيار عشوائي للتصنيفات` button (fills the categories only) and `إلغاء تحديد التصنيفات` (clears the categories only).
- The category picker shows team-striped chips, as today.
- **Buttons:** primary `التالي: اختيار القوى` (enabled when all categories are chosen) and secondary `رجوع للإعدادات`.

**③ Powers** (`setup/SetupPowersPage.svelte`)
- The sticky turn banner shows the power turn, using the existing `PowerDraft` panel (trays and cards).
- **Toolbar:** `اختيار عشوائي للقوى` (fills both teams' powers only) and `إلغاء تحديد القوى` (clears the powers only).
- **Buttons:** primary `إنشاء اللعبة` (enabled when both teams have 3) and secondary `رجوع للتصنيفات`.

### Calls I made (check these)

- **One random button per page, each scoped to its page.** Earlier there was one button for categories and powers together. With separate pages, a button that also changed a page you can't see would be surprising.
- **The powers page can only be reached once all categories are chosen.** That keeps "categories, then powers", so the old "complete the categories first" lock message is no longer needed and gets removed.
- **The banner's own step list is removed.** The step bar already shows where you are.

---

### Task 1: Page state and scoped actions in the controller

**Files:** `src/app/setupController.svelte.ts`, `src/components/layout/ScreenRouter.svelte`

**Produces:**
- `type SetupPage = 'settings' | 'categories' | 'powers'`
- `setupPage = $state<SetupPage>('settings')`
- `goToSetupPage(page: SetupPage): void`: ignored for `powers` unless `categoriesComplete`
- `randomizeCategories()`: categories only
- `randomizePowers()`
- `clearCategories()`
- `clearPowers()`
- `startNewSetup` sets `setupPage = 'settings'`.

- [ ] Implement it. `draftStep` stays derived as today, for the banner text.
- [ ] Run `npm run check` → 0 errors, and `npm test` → all pass.

### Task 2: Step bar and the three page components

**Files:**
- Create: `src/components/setup/SetupStepper.svelte`, `SetupSettingsPage.svelte`, `SetupCategoriesPage.svelte`, `SetupPowersPage.svelte`
- Modify: `src/components/screens/SetupScreen.svelte` (the shell only), `src/components/setup/DraftTurnBanner.svelte` (drop the step list), `src/components/setup/PowerDraft.svelte` (drop the `locked` prop and message)

- [ ] **`SetupStepper`:**
  - Props: `current: SetupPage`, `categoriesComplete: boolean`, `onGo(page)`.
  - Completed steps are buttons, so you can jump back. Later steps are disabled.
  - Uses `<ol>` with `aria-current="step"`.
- [ ] Move the existing markup into the three pages without changing behaviour, then add the team cards on the settings page.
- [ ] Run `npm run check` → 0 errors.

### Task 3: Styles

**File:** `src/styles/global.css`, in a new section "Setup pages".

- [ ] **Step bar:**
  - numbered circles joined by lines
  - current step: amber; completed: green ✓; upcoming: muted
  - wraps on phones
- [ ] **Team cards:**
  - `--team-color` top border and a soft tint
  - the name input and swatches inside
  - two columns at ≥ 700 px, otherwise stacked
- [ ] **Match settings card:** the existing card style, with the settings stacked and separated by thin dividers.
- [ ] **Page action bar:** the primary button on the start side, back on the end side. Full-width buttons on phones.
- [ ] Remove styles that are no longer used (the old `.team-color-setup` layout, if the cards replace it). Leave no dead CSS.

### Task 4: Verification and docs

- [ ] Run `npm test`, `npm run check` and `npm run build` → all pass.
- [ ] **Browser check at 375 px and 1280 px**, in a separate tab on `127.0.0.1` so the user's saved game is untouched:
  - Walk settings → categories → powers → create.
  - Go back from page 3 to page 1, change a team name, and return. The picks are kept.
  - Lower the category count. Each team's block is trimmed.
  - The step bar jumps back but not forward.
  - Each random and clear button only touches its own page.
  - Keyboard: Tab reaches every control, with a visible focus.
- [ ] **README** "Starting a match" steps rewritten for the three pages. Local `AGENTS.md` note on `components/setup/`, and a `memory.md` entry.
