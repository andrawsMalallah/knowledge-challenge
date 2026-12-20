/**
 * Host actions during a match. Each one asks the engine for the next session,
 * saves it (AppState.persist) and only then moves to the screen the saved phase names.
 */
import { beginCorrection, cancelCorrection, confirmCorrection, confirmScoring, setCorrectionOutcome } from '../engine/correction';
import { openSelectedQuestion, showAnswer } from '../engine/lifecycle';
import { cancelSelection, selectOwnTile, togglePower } from '../engine/lifelines';
import {
  beginTie, beginTieCorrection, cancelTieCorrection, confirmTieAnswer, confirmTieCorrection, endTieAsDraw, openTieQuestion,
  resumeEarlyDraw, returnToTiePreparation, revealTieAnswer, setTieCorrection, tieQuestion
} from '../engine/tiebreaker';
import { pauseQuestionTimer, restorePausedSession, withTimerCheckpoint } from '../engine/timerSession';
import { deleteSavedGames, readSession } from '../services/storage';
import type { Outcome, Power, Session, TeamId } from '../types/game';
import type { AppState } from './appState.svelte';

const messageOf = (cause: unknown, fallback: string) => cause instanceof Error ? cause.message : fallback;

export class GameActions {
  constructor(private readonly app: AppState) {}

  // ---- Board and question flow -------------------------------------------------

  async chooseTile(questionId: string): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy) return;
    try {
      // Remember the board position so returning to the board restores it.
      if (await app.persist(selectOwnTile({ ...app.game, boardScrollY: window.scrollY }, questionId))) app.screen = 'prequestion';
    } catch (cause) {
      app.error = messageOf(cause, 'تعذر اختيار السؤال');
    }
  }

  async togglePower(power: Power, actor: TeamId): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy) return;
    try {
      await app.persist(togglePower(app.game, power, actor));
    } catch (cause) {
      app.error = messageOf(cause, 'تعذر تفعيل القوة');
    }
  }

  /** Deselect the tile (refunding an uncommitted power) and return to the board. */
  async cancelTileSelection(): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy) return;
    try {
      if (await app.persist(cancelSelection(app.game))) app.screen = 'board';
    } catch (cause) {
      app.error = messageOf(cause, 'تعذر العودة');
    }
  }

  /** Go back to the board but keep the selected question (and pause its timer). */
  async returnToBoardKeepingQuestion(): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy) return;
    if (await app.persist(pauseQuestionTimer(app.game))) app.screen = 'board';
  }

  /** From the board's "continue question" button back to the saved question phase. */
  resumePendingQuestion(): void {
    this.app.screen = this.app.screenFor(this.app.game!);
  }

  async openQuestion(): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy) return;
    try {
      const next = openSelectedQuestion(app.game);
      if (await app.persistAndMarkUsed(next, app.activeTile!.question.id)) app.screen = 'question';
    } catch {
      app.error = 'تعذر فتح السؤال.';
    }
  }

  async setTimerPaused(pause: boolean): Promise<void> {
    const app = this.app;
    const game = app.game;
    if (!game || !game.timer || !game.timerEnabled || app.busy) return;
    if (await app.persist(withTimerCheckpoint(game, { ...game.timer, paused: pause }))) app.lastTick = 0;
  }

  /** The timer button flips between running and paused. */
  toggleTimer(): void {
    void this.setTimerPaused(!this.app.paused);
  }

  /** Opening a legacy question image pauses a running timer. */
  async handleMediaOpenChange(open: boolean): Promise<void> {
    const game = this.app.game;
    if (open && game?.timer && !game.timer.paused) await this.setTimerPaused(true);
  }

  async revealAnswer(): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy) return;
    try {
      if (await app.persist(showAnswer(app.game))) {
        app.screen = 'scoring';
        app.selectedOutcome = undefined;
      }
    } catch {
      app.error = 'لم يسمح بعد بعرض الإجابة.';
    }
  }

  selectOutcome(outcome: Outcome): void {
    this.app.selectedOutcome = outcome;
  }

  async confirmOutcome(): Promise<void> {
    const app = this.app;
    if (!app.game || !app.activeTile || !app.selectedOutcome || app.busy) return;
    try {
      const next = confirmScoring(app.game, app.selectedOutcome);
      if (await app.persist(next)) {
        // The domain engine is the sole authority for progression and results.
        // Use the committed result to choose the next screen.
        app.screen = app.screenFor(next);
        app.selectedOutcome = undefined;
      }
    } catch {
      app.error = 'تعذر تأكيد النتيجة.';
    }
  }

  // ---- Regular-result correction ------------------------------------------------

  async requestRegularCorrection(): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy || !await app.requestConfirmation({
      title: 'تصحيح النتيجة', message: 'هل تريد التراجع عن آخر نتيجة لتصحيحها؟', confirmLabel: 'فتح التصحيح'
    })) return;
    try {
      if (await app.persist(beginCorrection(app.game))) app.screen = 'correction';
    } catch (cause) {
      app.error = messageOf(cause, 'تعذر التراجع');
    }
  }

  async selectCorrectionOutcome(outcome: Outcome): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy) return;
    try {
      await app.persist(setCorrectionOutcome(app.game, outcome));
    } catch (cause) {
      app.error = messageOf(cause, 'تعذر تغيير الإجابة');
    }
  }

  async finishCorrection(save: boolean): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy) return;
    try {
      const next = save ? confirmCorrection(app.game) : cancelCorrection(app.game);
      if (await app.persist(next)) app.screen = app.screenFor(next);
    } catch (cause) {
      app.error = messageOf(cause, 'تعذر إتمام التصحيح');
    }
  }

  // ---- Leaving and resuming ------------------------------------------------------

  /** Every "End game" action: deletes the game after a warning. */
  async endGameEarly(): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy || !await app.requestConfirmation({
      title: 'إنهاء اللعبة',
      message: 'إنهاء اللعبة وحذف تقدمها المحفوظ؟ ستعود إلى الصفحة الرئيسية ولا يمكن متابعة هذه اللعبة.',
      confirmLabel: 'إنهاء اللعبة',
      danger: true
    })) return;
    app.busy = true;
    app.error = '';
    try {
      await deleteSavedGames();
      app.clearGameState();
      app.screen = 'home';
    } catch {
      app.error = 'تعذر إنهاء اللعبة. أعد المحاولة.';
    } finally {
      app.busy = false;
    }
  }

  /** Restore both timer copies from their persisted checkpoint, never from elapsed wall time. */
  async resumeSavedGame(): Promise<void> {
    const app = this.app;
    app.error = '';
    try {
      const saved = await readSession();
      if (!saved) return;
      const restored = restorePausedSession(saved);
      // Persist paused restoration before exposing the recovered game to the host.
      if (!await app.persist(restored)) return;
      app.screen = app.screenFor(restored);
    } catch {
      app.error = 'تعذر قراءة اللعبة المحفوظة؛ لن يتم حذفها.';
    }
  }

  /** Home keeps the game; a running timer is paused and saved first. */
  async goHome(): Promise<void> {
    const app = this.app;
    if (!app.game) {
      app.screen = 'home';
      return;
    }
    if (app.game.timer && !app.game.timer.paused) {
      if (!await app.persist(pauseQuestionTimer(app.game))) return;
    }
    app.screen = 'home';
  }

  // ---- Tiebreaker ----------------------------------------------------------------

  /** Apply one tiebreaker transition, save it and follow its phase. */
  async applyTieTransition(change: (session: Session) => Session): Promise<void> {
    const app = this.app;
    if (!app.game || app.busy) return;
    try {
      const next = change(app.game);
      if (await app.persist(next)) app.screen = app.screenFor(next);
    } catch (cause) {
      app.error = messageOf(cause, 'تعذر تحديث الجولة الفاصلة');
    }
  }

  beginTiebreaker(): void { void this.applyTieTransition(beginTie); }
  revealTieAnswer(): void { void this.applyTieTransition(revealTieAnswer); }
  resumeEarlyDraw(): void { void this.applyTieTransition(resumeEarlyDraw); }
  confirmTieCorrection(): void { void this.applyTieTransition(confirmTieCorrection); }
  cancelTieCorrection(): void { void this.applyTieTransition(cancelTieCorrection); }

  async openNextTieQuestion(): Promise<void> {
    const app = this.app;
    if (!app.game?.tie || app.busy) return;
    try {
      const question = tieQuestion(app.game.tie);
      if (!question) throw new Error('السؤال الفاصل غير متاح');
      const next = openTieQuestion(app.game);
      if (await app.persistAndMarkUsed(next, question.id)) app.screen = app.screenFor(next);
    } catch (cause) {
      app.error = messageOf(cause, 'تعذر فتح السؤال الفاصل');
    }
  }

  async leaveTieQuestion(): Promise<void> {
    if (await this.app.requestConfirmation({
      title: 'العودة للاستعداد', message: 'العودة إلى استعداد الجولة الفاصلة مع حفظ الوقت؟', confirmLabel: 'العودة للاستعداد'
    })) await this.applyTieTransition(returnToTiePreparation);
  }

  /** Ends the match as a draw. The match stays saved, so the result screen can resume the tiebreaker. */
  async endTiebreakerAsDraw(): Promise<void> {
    if (await this.app.requestConfirmation({
      title: 'إنهاء بالتعادل',
      message: 'إيقاف الجولة الفاصلة وإعلان التعادل؟ تبقى اللعبة محفوظة ويمكن متابعة الجولة الفاصلة لاحقًا من شاشة النتيجة.',
      confirmLabel: 'إعلان التعادل'
    })) await this.applyTieTransition(endTieAsDraw);
  }

  async requestTieCorrection(): Promise<void> {
    if (await this.app.requestConfirmation({
      title: 'تصحيح السؤال الفاصل', message: 'التراجع عن آخر نتيجة فاصلة؟', confirmLabel: 'فتح التصحيح'
    })) await this.applyTieTransition(beginTieCorrection);
  }

  confirmTieOutcome(): void {
    const app = this.app;
    if (app.selectedOutcome) {
      const outcome = app.selectedOutcome;
      void this.applyTieTransition(session => confirmTieAnswer(session, outcome)).then(() => { app.selectedOutcome = undefined; });
    }
  }

  selectTieCorrection(outcome: Outcome): void {
    void this.applyTieTransition(session => setTieCorrection(session, outcome));
  }
}
