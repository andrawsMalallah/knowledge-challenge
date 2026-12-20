/**
 * State shared by every part of the app shell, plus the save and confirmation
 * helpers that all game transitions go through. Feature controllers receive this
 * object instead of importing each other.
 */
import { pauseQuestionTimer } from '../engine/timerSession';
import { hasGameControl } from '../services/tabControl';
import { saveSession, saveSessionAndMarkQuestionUsed } from '../services/storage';
import type { ConfirmationHandle, ConfirmationOptions } from '../types/confirmation';
import type { Outcome, Session } from '../types/game';

export type Screen = 'home' | 'setup' | 'board' | 'prequestion' | 'question' | 'scoring' | 'correction'
  | 'tie-intro' | 'tie-ready' | 'tie-question' | 'tie-scoring' | 'tie-correction' | 'result' | 'how-to-play';
export type ControlState = 'checking' | 'owner' | 'read-only' | 'unsupported';

export interface QuestionHistoryModalHandle {
  show(): Promise<void>;
  dismiss(): void;
}

export class AppState {
  // Engine transitions replace immutable snapshots. Deep Svelte proxies cannot
  // cross structuredClone or IndexedDB transaction boundaries, hence $state.raw.
  game = $state.raw<Session | null>(null);
  /** A transition whose save failed. Play is blocked until it is retried. */
  pendingSave = $state.raw<Session | null>(null);
  screen = $state<Screen>('home');
  busy = $state(false);
  error = $state('');
  controlState = $state<ControlState>('checking');
  selectedOutcome = $state<Outcome | undefined>(undefined);

  confirmationModal = $state<ConfirmationHandle>();
  questionHistoryModal = $state<QuestionHistoryModalHandle>();
  confirmationPending = $state(false);
  /** Resolves when the open confirmation closes; preparation waits for it before saving. */
  confirmationFinished: Promise<void> = Promise.resolve();

  /** Home-screen summary of the saved game: the two team names, e.g. "team A × team B"; empty when nothing is saved. */
  savedSummary = $state('');
  /** How far the saved match has got, shown as a bar under the summary. */
  savedProgress = $state<{ completed: number; total: number }>();
  preparationAvailable = $state(false);
  usedQuestionCount = $state(0);
  usedQuestionIds = $state.raw<string[]>([]);

  /** performance.now() of the previous timer tick; 0 means "restart elapsed-time measurement". */
  lastTick = 0;
  /** True while a timer checkpoint save is in flight, so ticks do not overlap saves. */
  savingTimer = false;

  /** The tile whose question is selected, open or being scored. */
  readonly activeTile = $derived(this.game?.tiles.find(tile => tile.question.id === this.game?.activeId));
  readonly paused = $derived(this.game?.timer?.paused ?? true);
  readonly timerRunning = $derived(
    (this.screen === 'question' || this.screen === 'tie-question') && !!this.game?.timerEnabled && !!this.game?.timer
    && !this.game.timer.paused && !this.busy && !this.pendingSave && !this.confirmationPending
  );

  /** Shown on the screen the saved game was on; `phase` values are valid screens. */
  screenFor(session: Session): Screen {
    return session.phase as Screen;
  }

  setUsedQuestions(used: string[]): void {
    this.usedQuestionCount = used.length;
    this.usedQuestionIds = used;
  }

  clearGameState(): void {
    this.game = null;
    this.pendingSave = null;
    this.savedSummary = '';
    this.savedProgress = undefined;
    this.preparationAvailable = false;
    this.selectedOutcome = undefined;
    this.lastTick = 0;
  }

  /** Save first, then show the new state. A failed save keeps a paused copy for Retry. */
  async persist(next: Session): Promise<boolean> {
    this.busy = true;
    this.error = '';
    try {
      await saveSession(next);
      this.game = next;
      this.pendingSave = null;
      return true;
    } catch {
      this.pendingSave = pauseQuestionTimer(next);
      this.error = 'تعذر حفظ التقدم. الرجاء إعادة المحاولة قبل المتابعة.';
      return false;
    } finally {
      this.busy = false;
    }
  }

  /** Like persist, and also records the question as used now that it is on screen. */
  async persistAndMarkUsed(next: Session, questionId: string): Promise<boolean> {
    this.busy = true;
    this.error = '';
    try {
      const history = await saveSessionAndMarkQuestionUsed(next, questionId);
      this.setUsedQuestions(history.used);
      this.game = next;
      this.pendingSave = null;
      return true;
    } catch {
      this.pendingSave = pauseQuestionTimer(next);
      this.error = 'تعذر حفظ السؤال في سجل الاستخدام. أعد المحاولة قبل المتابعة.';
      return false;
    } finally {
      this.busy = false;
    }
  }

  async retrySave(): Promise<void> {
    if (!this.pendingSave) return;
    if (await this.persist(this.pendingSave)) this.screen = this.screenFor(this.game!);
  }

  /**
   * Ask the host to confirm. A running timer is paused and saved first so the
   * dialog never spends answer time. `onAccept` runs before the dialog promise settles.
   */
  async requestConfirmation(options: ConfirmationOptions, onAccept?: () => void): Promise<boolean> {
    if (this.confirmationPending || this.pendingSave || !hasGameControl() || !this.confirmationModal) return false;
    this.confirmationPending = true;
    let finish!: () => void;
    this.confirmationFinished = new Promise<void>(resolve => { finish = resolve; });
    try {
      if (this.game?.timer && !this.game.timer.paused) {
        const checkpoint = pauseQuestionTimer(this.game);
        this.game = checkpoint;
        this.lastTick = 0;
        if (!await this.persist(checkpoint)) return false;
      }
      const accepted = await this.confirmationModal.ask(options);
      if (!accepted || !hasGameControl()) return false;
      onAccept?.();
      return true;
    } finally {
      this.confirmationPending = false;
      finish();
    }
  }
}
