/**
 * The setup screen: team names/colors, timer and tiebreaker settings, category
 * selection, the power draft, and creating a new match. It is split into three
 * pages (settings → categories → powers) so no single page gets long. Settings are restored from and saved to
 * localStorage; the match itself only ever lives in IndexedDB.
 */
import {
  DEFAULT_CATEGORY_COUNT, DEFAULT_FREEZE_THRESHOLD, FREEZE_THRESHOLD_OPTIONS, DEFAULT_TEAM_COLORS, DEFAULT_TEAM_NAMES, DEFAULT_TIE_LIMIT, TEAM_PALETTE,
  type CategoryCount, type FreezeThreshold
} from '../config/gameConfig';
import { assignBalancedAvoiding, selectRandomCategoryIds, selectTiebreakersAvoiding } from '../engine/assignment';
import { tick } from 'svelte';
import {
  canOpenSetupPage, emptyCategoryPicks, emptyPicks, isDraftComplete, nextBlockPicker, nextPowerPicker, pickPower, randomPowerPicks,
  removePick, splitIntoBlocks, toggleCategoryPick, type CategoryPicks, type PowerPicks, type SetupPage
} from '../engine/setupDraft';
import { opposite } from '../engine/rules';
import { freezeCanTrigger } from '../engine/freezeBonus';
import { isPlayableMatch } from '../engine/sessionQueries';
import { createTieState } from '../engine/tiebreaker';
import { playableCategories } from '../services/categoryCatalog';
import { categoriesLabel } from '../services/formatting';
import { loadCategoryCatalog, loadSelectedQuestions, loadTiebreakerQuestions } from '../services/questionBank';
import { resetQuestionPools } from '../services/questionHistory.mjs';
import { loadSetupPreferences, saveSetupPreferences } from '../services/settings';
import { deleteSavedGames, readQuestionHistory, readSession, savePreparationWithQuestionHistory } from '../services/storage';
import { hasGameControl } from '../services/tabControl';
import type { CategoryCatalog } from '../types/catalog';
import type { Category, Power, Session, TeamId } from '../types/game';
import type { AppState } from './appState.svelte';
import { errorMessage, type PreparationController } from './preparationController.svelte';

export type { SetupPage };

export class SetupController {
  readonly palette = TEAM_PALETTE;
  /** The setup page on screen. Not saved: a new setup always opens on the settings page. */
  setupPage = $state<SetupPage>('settings');
  teamAName = $state(DEFAULT_TEAM_NAMES.A);
  teamBName = $state(DEFAULT_TEAM_NAMES.B);
  teamAColor = $state(DEFAULT_TEAM_COLORS.A);
  teamBColor = $state(DEFAULT_TEAM_COLORS.B);
  timerEnabled = $state(true);
  tieLimit = $state(DEFAULT_TIE_LIMIT);
  /** Freeze bonus threshold for the next match; 'off' creates a match without the bonus. */
  freezeThreshold = $state<FreezeThreshold | 'off'>(DEFAULT_FREEZE_THRESHOLD);
  categoryCount = $state<CategoryCount>(DEFAULT_CATEGORY_COUNT);
  /** Who picked which category: only the turn order needs it, the match plays every chosen category. */
  categoryPicks = $state<CategoryPicks>(emptyCategoryPicks());
  readonly selectedCategoryIds = $derived([...this.categoryPicks.A, ...this.categoryPicks.B]);
  /** Each team picks half of the categories (4, 6 and 8 all split evenly). */
  readonly categoriesPerTeam = $derived(this.categoryCount / 2);

  categories = $state.raw<Category[]>([]);
  catalog = $state.raw<CategoryCatalog>();
  categoriesLoading = $state(false);
  tiebreakerCount = $state(0);
  /** Team that starts the match; it also picks its whole block of categories first. */
  draftStarter = $state<TeamId>('A');
  readonly draftTurn = $derived(nextBlockPicker(
    { A: this.categoryPicks.A.length, B: this.categoryPicks.B.length }, this.draftStarter, this.categoriesPerTeam));

  powerPicks = $state<PowerPicks>(emptyPicks());
  /** The match starter already gets the first category and the first board turn, so the other team opens the power draft. */
  readonly powerStarter = $derived(opposite(this.draftStarter));
  readonly categoriesComplete = $derived(this.selectedCategoryIds.length === this.categoryCount);
  readonly powerTurn = $derived(nextPowerPicker(this.powerPicks, this.powerStarter));

  constructor(private readonly app: AppState, private readonly preparation: PreparationController) {
    this.restorePreferences();
    $effect(() => {
      saveSetupPreferences({
        teamAName: this.teamAName, teamBName: this.teamBName, teamAColor: this.teamAColor,
        teamBColor: this.teamBColor, timerEnabled: this.timerEnabled, tieLimit: Number(this.tieLimit),
        categoryCount: this.categoryCount, categoryIds: this.selectedCategoryIds, powerPicks: this.powerPicks,
        freezeThreshold: this.freezeThreshold
      });
    });
  }

  /** LocalStorage holds only setup preferences, never the authoritative score or game. */
  private restorePreferences(): void {
    const restored = loadSetupPreferences();
    if (!restored) return;
    this.teamAName = restored.teamAName;
    this.teamBName = restored.teamBName;
    // Colors must come from the palette and differ between teams.
    const restoredAColor = this.palette.includes(restored.teamAColor) ? restored.teamAColor : this.palette[0];
    this.teamAColor = restoredAColor;
    this.teamBColor = this.palette.includes(restored.teamBColor) && restored.teamBColor !== restoredAColor
      ? restored.teamBColor : this.palette.find(color => color !== restoredAColor)!;
    this.timerEnabled = restored.timerEnabled;
    this.tieLimit = restored.tieLimit;
    this.freezeThreshold = restored.freezeThreshold;
    this.categoryCount = restored.categoryCount;
    this.lowerUnreachableFreeze();
    this.categoryPicks = splitIntoBlocks(restored.categoryIds, this.draftStarter, restored.categoryCount / 2);
    this.powerPicks = restored.powerPicks ?? emptyPicks();
  }

  /** A freeze threshold that the chosen board is too small for drops to the highest one it allows. */
  private lowerUnreachableFreeze(): void {
    if (this.freezeThreshold === 'off' || freezeCanTrigger(this.freezeThreshold, this.categoryCount)) return;
    this.freezeThreshold = FREEZE_THRESHOLD_OPTIONS.filter(option => freezeCanTrigger(option, this.categoryCount)).at(-1)!;
  }

  /** Blocked while saving, confirming or without tab control, like every other action. */
  private get actionBlocked(): boolean {
    const app = this.app;
    return app.busy || !!app.pendingSave || app.confirmationPending || !hasGameControl();
  }

  /** "New game" deletes the previous game immediately and resets setup to defaults. */
  async startNewSetup(): Promise<void> {
    const app = this.app;
    if (this.actionBlocked) return;
    // Starting over deletes the saved match, so a match that can still be played needs a yes first.
    // A finished match (but not a draw called mid-tiebreaker, which can be resumed) is replaced silently.
    // On Home the save is read here rather than trusting the summary, which may not have loaded yet;
    // a save that can't be read is never deleted without asking.
    let unfinishedMatch: boolean;
    if (app.screen === 'home') {
      try {
        const saved = await readSession();
        unfinishedMatch = !!saved && isPlayableMatch(saved);
      } catch {
        unfinishedMatch = true;
      }
    } else {
      unfinishedMatch = !!app.game && isPlayableMatch(app.game);
    }
    if (unfinishedMatch && !await app.requestConfirmation({
      title: 'لعبة جديدة',
      message: 'بدء لعبة جديدة يحذف اللعبة المحفوظة ولا يمكن متابعتها بعد ذلك. هل تريد المتابعة؟',
      confirmLabel: 'حذف وبدء لعبة جديدة',
      danger: true
    })) return;
    app.busy = true;
    app.error = '';
    try {
      await deleteSavedGames();
      app.clearGameState();
      this.teamAName = DEFAULT_TEAM_NAMES.A;
      this.teamBName = DEFAULT_TEAM_NAMES.B;
      this.teamAColor = DEFAULT_TEAM_COLORS.A;
      this.teamBColor = DEFAULT_TEAM_COLORS.B;
      this.timerEnabled = true;
      this.tieLimit = DEFAULT_TIE_LIMIT;
      this.freezeThreshold = DEFAULT_FREEZE_THRESHOLD;
      this.categoryCount = DEFAULT_CATEGORY_COUNT;
      this.categoryPicks = emptyCategoryPicks();
      this.powerPicks = emptyPicks();
      this.draftStarter = Math.random() < 0.5 ? 'A' : 'B';
      this.setupPage = 'settings';
      app.screen = 'setup';
      await this.refreshCategories();
    } catch {
      app.error = 'تعذر بدء لعبة جديدة. أعد المحاولة.';
    } finally {
      app.busy = false;
    }
  }

  async refreshCategories(): Promise<void> {
    const app = this.app;
    this.categoriesLoading = true;
    try {
      const [loadedCatalog, ties, history] = await Promise.all([loadCategoryCatalog(), loadTiebreakerQuestions(), readQuestionHistory()]);
      this.catalog = loadedCatalog;
      this.tiebreakerCount = ties.length;
      app.setUsedQuestions(history.used);
      this.categories = playableCategories(loadedCatalog);
      // Drop saved selections that are no longer playable.
      const isPlayable = (id: string) => this.categories.some(category => category.id === id);
      this.categoryPicks = { A: this.categoryPicks.A.filter(isPlayable), B: this.categoryPicks.B.filter(isPlayable) };
    } catch (cause) {
      app.error = cause instanceof Error ? cause.message : 'تعذر تحميل التصنيفات';
    } finally {
      this.categoriesLoading = false;
    }
  }

  /** Changing pages never touches the picks, so going back and returning keeps everything chosen so far. */
  goToSetupPage(page: SetupPage): void {
    if (!canOpenSetupPage(page, this.categoriesComplete) || page === this.setupPage) return;
    this.setupPage = page;
    // An error from the previous page (e.g. a failed random pick) no longer applies here.
    this.app.error = '';
    void tick().then(() => {
      // The new page starts at its top, not at the scroll position of the long category list.
      window.scrollTo(0, 0);
      // The pressed Next/Back button is gone, so keyboard and screen-reader focus moves to the new current step instead of the page body.
      document.querySelector<HTMLElement>('.setup-step-current')?.focus({ preventScroll: true });
    });
  }

  toggleCategory(id: string): void {
    if (!this.categories.some(category => category.id === id)) return;
    this.categoryPicks = toggleCategoryPick(this.categoryPicks, this.draftStarter, this.categoriesPerTeam, id);
  }

  setCategoryCount(count: CategoryCount): void {
    this.categoryCount = count;
    this.lowerUnreachableFreeze();
    // A smaller count trims each team's own block, so neither team loses picks to the other.
    this.categoryPicks = { A: this.categoryPicks.A.slice(0, count / 2), B: this.categoryPicks.B.slice(0, count / 2) };
  }

  // Each page's random and clear buttons touch only that page's picks: a button should never change a page you can't see.
  randomizeCategories(): void {
    const app = this.app;
    if (this.actionBlocked || this.categoriesLoading) return;
    try {
      this.categoryPicks = splitIntoBlocks(selectRandomCategoryIds(this.categories, this.categoryCount), this.draftStarter, this.categoriesPerTeam);
      app.error = '';
    } catch (selectionError) {
      app.error = selectionError instanceof Error ? selectionError.message : 'تعذر اختيار التصنيفات عشوائيًا.';
    }
  }

  clearCategories(): void {
    if (this.actionBlocked || this.categoriesLoading) return;
    this.categoryPicks = emptyCategoryPicks();
  }

  randomizePowers(): void {
    if (this.actionBlocked || !this.categoriesComplete) return;
    this.powerPicks = randomPowerPicks();
  }

  clearPowers(): void {
    if (this.actionBlocked) return;
    this.powerPicks = emptyPicks();
  }

  /** Powers are drafted only after the categories, so the two steps never interleave. */
  pickPower(power: Power): void {
    if (this.actionBlocked || !this.categoriesComplete) return;
    this.powerPicks = pickPower(this.powerPicks, this.powerStarter, power);
  }

  removePowerPick(team: TeamId, power: Power): void {
    if (this.actionBlocked) return;
    this.powerPicks = removePick(this.powerPicks, team, power);
  }

  /** Freeze questions for the chosen categories, save them as a preparation, then prepare. */
  async createGame(): Promise<void> {
    const app = this.app;
    if (this.categoriesLoading || this.tiebreakerCount < this.tieLimit * 2) {
      app.error = 'بنك الأسئلة الفاصلة غير كافٍ لعدد المحاولات المحدد.';
      return;
    }
    if (this.selectedCategoryIds.length !== this.categoryCount) {
      app.error = `اختر ${categoriesLabel(this.categoryCount)} قبل بدء اللعبة`;
      return;
    }
    if (!isDraftComplete(this.powerPicks)) {
      app.error = 'اختر 3 قوى لكل فريق قبل بدء اللعبة';
      return;
    }
    if (this.teamAColor === this.teamBColor) {
      app.error = 'يجب أن يكون لكل فريق لون مختلف';
      return;
    }
    app.error = '';
    const chosen = this.categories.filter(category => this.selectedCategoryIds.includes(category.id));
    try {
      app.busy = true;
      this.preparation.message = 'تحميل أسئلة التصنيفات والتحقق من صعوبتها';
      const [questionBank, tiebreakerPool, history] = await Promise.all([
        loadSelectedQuestions(chosen), loadTiebreakerQuestions(), readQuestionHistory()
      ]);
      const usedIds = new Set(history.used);
      const normalSelection = assignBalancedAvoiding(chosen, questionBank, usedIds);
      if (tiebreakerPool.length < this.tieLimit * 2) throw new Error('أسئلة الجولة الفاصلة غير كافية');
      const tieSelection = selectTiebreakersAvoiding(tiebreakerPool, this.tieLimit * 2, usedIds);
      // Pools that ran out of unused questions start a new cycle.
      const nextHistory = resetQuestionPools(history, [...normalSelection.resetIds, ...tieSelection.resetIds]);
      const first = this.draftStarter;
      const next: Session = {
        version: 1,
        teams: {
          A: { id: 'A', name: this.teamAName.trim() || DEFAULT_TEAM_NAMES.A, color: this.teamAColor, score: 0, used: [], powers: [...this.powerPicks.A] },
          B: { id: 'B', name: this.teamBName.trim() || DEFAULT_TEAM_NAMES.B, color: this.teamBColor, score: 0, used: [], powers: [...this.powerPicks.B] }
        },
        categories: chosen,
        tiles: normalSelection.tiles,
        turn: first,
        timerEnabled: this.timerEnabled,
        tieLimit: this.tieLimit,
        // Left out when off: a missing threshold is how old saves and bonus-free matches both read.
        ...(this.freezeThreshold === 'off' ? {} : { freezeThreshold: this.freezeThreshold }),
        phase: 'board',
        tie: createTieState(tieSelection.questions, this.tieLimit, first)
      };
      const savedHistory = await savePreparationWithQuestionHistory(next, nextHistory);
      app.setUsedQuestions(savedHistory.used);
      app.preparationAvailable = true;
      await this.preparation.completePreparation(next);
    } catch (cause) {
      app.error = errorMessage(cause, 'تعذر تجهيز اللعبة');
    } finally {
      app.busy = false;
      this.preparation.message = '';
    }
  }
}
