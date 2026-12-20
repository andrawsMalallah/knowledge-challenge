/**
 * Drives the question timer. Time is measured with performance.now() between ticks
 * of one stable interval and saved as checkpoints; hiding the page pauses the timer,
 * so recovery never spends background wall-clock time.
 */
import { TIMER_CHECKPOINT_INTERVAL_MS, TIMER_TICK_INTERVAL_MS } from '../config/gameConfig';
import { tickTimer } from '../engine/timer';
import { pauseQuestionTimer, withTimerCheckpoint } from '../engine/timerSession';
import { saveSession } from '../services/storage';
import { hasGameControl } from '../services/tabControl';
import type { AppState } from './appState.svelte';

export function runTimerLoop(app: AppState): void {
  let lastCheckpoint = 0;

  // One stable interval; changes to reactive game state must not restart the clock.
  // The elapsed clock is reset explicitly whenever a timer starts or is paused.
  $effect(() => {
    const interval = setInterval(() => {
      if (!hasGameControl() || !app.timerRunning || !app.game?.timer) {
        app.lastTick = 0;
        return;
      }
      const now = performance.now();
      if (!app.lastTick) {
        app.lastTick = now;
        return;
      }
      const elapsed = Math.max(0, now - app.lastTick);
      app.lastTick = now;
      const snapshot = app.game;
      // Shootout attempts have no 15-second chance for the other team.
      const allowStealPhase = !(app.screen === 'tie-question' && snapshot.tie?.format === 'shootout');
      const nextTimer = tickTimer(snapshot.timer!, elapsed, allowStealPhase);
      if (nextTimer === snapshot.timer) return;
      const updated = withTimerCheckpoint(snapshot, nextTimer);
      app.game = updated;
      if (updated.phase !== snapshot.phase) {
        app.screen = app.screenFor(updated);
        app.selectedOutcome = undefined;
      }
      const phaseChanged = nextTimer.phase !== snapshot.timer!.phase;
      if (!app.savingTimer && (phaseChanged || nextTimer.paused || now - lastCheckpoint >= TIMER_CHECKPOINT_INTERVAL_MS)) {
        app.savingTimer = true;
        lastCheckpoint = now;
        void saveSession(updated).catch(() => {
          // Never keep counting down after a failed authoritative checkpoint.
          if (!app.game || app.game.phase !== updated.phase) return;
          app.game = pauseQuestionTimer(app.game);
          app.pendingSave = app.game;
          app.error = 'تعذر حفظ المؤقت. أعد المحاولة قبل المتابعة.';
        }).finally(() => { app.savingTimer = false; });
      }
    }, TIMER_TICK_INTERVAL_MS);
    return () => clearInterval(interval);
  });

  // Hiding the page (switching apps, locking the phone) pauses and saves the timer.
  $effect(() => {
    const handler = () => {
      if (!hasGameControl() || !document.hidden || !app.game?.timer || app.game.timer.paused) return;
      const checkpoint = pauseQuestionTimer(app.game);
      app.game = checkpoint;
      app.lastTick = 0;
      void saveSession(checkpoint).catch(() => {
        app.pendingSave = checkpoint;
        app.error = 'تعذر حفظ المؤقت بعد إخفاء التطبيق.';
      });
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  });
}
