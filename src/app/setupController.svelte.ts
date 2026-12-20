/**
 * The setup screen: team names/colors, timer and tiebreaker settings, category
 * selection, and creating a new match. Settings are restored from and saved to
 * localStorage; the match itself only ever lives in IndexedDB.
 */
import {
  DEFAULT_CATEGORY_COUNT, DEFAULT_TEAM_COLORS, DEFAULT_TEAM_NAMES, DEFAULT_TIE_LIMIT, TEAM_PALETTE
} from '../config/gameConfig';
import { assignBalancedAvoiding, selectRandomCategoryIds, selectTiebreakersAvoiding } from '../engine/assignment';
import { opposite } from '../engine/rules';
import { createTieState } from '../engine/tiebreaker';
import { playableCategories } from '../services/categoryCatalog';
import { formatNumber } from '../services/formatting';
import { loadCategoryCatalog, loadSelectedQuestions, loadTiebreakerQuestions } from '../services/questionBank';
import { resetQuestionPools } from '../services/questionHistory.mjs';
import { loadSetupPreferences, saveSetupPreferences } from '../services/settings';
import { deleteSavedGames, readQuestionHistory, savePreparationWithQuestionHistory } from '../services/storage';
import { hasGameControl } from '../services/tabControl';
import type { CategoryCatalog } from '../types/catalog';
import type { Category, Session, TeamId } from '../types/game';
import type { AppState } from './appState.svelte';
import { errorMessage, type PreparationController } from './preparationController.svelte';

export type CategoryCount = 4 | 6 | 8;

export class SetupController {
  readonly palette = TEAM_PALETTE;
  teamAName = $state(DEFAULT_TEAM_NAMES.A);
  teamBName = $state(DEFAULT_TEAM_NAMES.B);
  teamAColor = $state(DEFAULT_TEAM_COLORS.A);
  teamBColor = $state(DEFAULT_TEAM_COLORS.B);
  timerEnabled = $state(true);
  tieLimit = $state(DEFAULT_TIE_LIMIT);
  categoryCount = $state<CategoryCount>(DEFAULT_CATEGORY_COUNT);
  selectedCategoryIds = $state<string[]>([]);

  categories = $state.raw<Category[]>([]);
  catalog = $state.raw<CategoryCatalog>();
  categoriesLoading = $state(false);
  tiebreakerCount = $state(0);
  /** Team that starts the match; teams take turns choosing categories from it. */
  draftStarter = $state<TeamId>('A');
  readonly draftTurn = $derived(this.selectedCategoryIds.length % 2 === 0 ? this.draftStarter : opposite(this.draftStarter));

  constructor(private readonly app: AppState, private readonly preparation: PreparationController) {
    this.restorePreferences();
    $effect(() => {
      saveSetupPreferences({
        teamAName: this.teamAName, teamBName: this.teamBName, teamAColor: this.teamAColor,
        teamBColor: this.teamBColor, timerEnabled: this.timerEnabled, tieLimit: Number(this.tieLimit),
        categoryCount: this.categoryCount, categoryIds: this.selectedCategoryIds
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
    this.categoryCount = restored.categoryCount;
    this.selectedCategoryIds = restored.categoryIds;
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
      this.categoryCount = DEFAULT_CATEGORY_COUNT;
      this.selectedCategoryIds = [];
      this.draftStarter = Math.random() < 0.5 ? 'A' : 'B';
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
      this.selectedCategoryIds = this.selectedCategoryIds
        .filter(id => this.categories.some(category => category.id === id))
        .slice(0, this.categoryCount);
    } catch (cause) {
      app.error = cause instanceof Error ? cause.message : 'تعذر تحميل التصنيفات';
    } finally {
      this.categoriesLoading = false;
    }
  }

  toggleCategory(id: string): void {
    if (!this.categories.some(category => category.id === id)) return;
    if (this.selectedCategoryIds.includes(id)) {
      this.selectedCategoryIds = this.selectedCategoryIds.filter(categoryId => categoryId !== id);
    } else if (this.selectedCategoryIds.length < this.categoryCount) {
      this.selectedCategoryIds = [...this.selectedCategoryIds, id];
    }
  }

  setCategoryCount(count: CategoryCount): void {
    this.categoryCount = count;
    this.selectedCategoryIds = this.selectedCategoryIds.slice(0, count);
  }

  randomizeCategories(): void {
    const app = this.app;
    if (this.actionBlocked || this.categoriesLoading) return;
    try {
      this.selectedCategoryIds = selectRandomCategoryIds(this.categories, this.categoryCount);
      app.error = '';
    } catch (selectionError) {
      app.error = selectionError instanceof Error ? selectionError.message : 'تعذر اختيار التصنيفات عشوائيًا.';
    }
  }

  clearSelectedCategories(): void {
    if (this.actionBlocked || this.categoriesLoading) return;
    this.selectedCategoryIds = [];
  }

  /** Freeze questions for the chosen categories, save them as a preparation, then prepare. */
  async createGame(): Promise<void> {
    const app = this.app;
    if (this.categoriesLoading || this.tiebreakerCount < this.tieLimit * 2) {
      app.error = 'بنك الأسئلة الفاصلة غير كافٍ لعدد المحاولات المحدد.';
      return;
    }
    if (this.selectedCategoryIds.length !== this.categoryCount) {
      app.error = `اختر ${formatNumber(this.categoryCount)} تصنيفات قبل بدء اللعبة`;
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
          A: { id: 'A', name: this.teamAName.trim() || DEFAULT_TEAM_NAMES.A, color: this.teamAColor, score: 0, used: [] },
          B: { id: 'B', name: this.teamBName.trim() || DEFAULT_TEAM_NAMES.B, color: this.teamBColor, score: 0, used: [] }
        },
        categories: chosen,
        tiles: normalSelection.tiles,
        turn: first,
        timerEnabled: this.timerEnabled,
        tieLimit: this.tieLimit,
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
