/**
 * The board remembers its scroll position in the saved game, so returning from a
 * question (or reloading) shows the same part of a long board.
 */
import { tick } from 'svelte';
import { BOARD_SCROLL_SAVE_DELAY_MS } from '../config/gameConfig';
import { saveSession } from '../services/storage';
import { hasGameControl } from '../services/tabControl';
import type { AppState } from './appState.svelte';

export function trackBoardScroll(app: AppState): void {
  // Restore the saved position whenever the board is shown.
  $effect(() => {
    if (app.screen !== 'board' || !app.game) return;
    const position = app.game.boardScrollY ?? 0;
    void tick().then(() => window.scrollTo(0, position));
  });

  // Save the position once scrolling pauses.
  $effect(() => {
    let checkpointTimer: ReturnType<typeof setTimeout>;
    const handler = () => {
      clearTimeout(checkpointTimer);
      checkpointTimer = setTimeout(() => {
        if (app.screen !== 'board' || !app.game || app.busy || app.pendingSave || app.confirmationPending || !hasGameControl()) return;
        if (Math.abs((app.game.boardScrollY ?? 0) - window.scrollY) < 1) return;
        app.game = { ...app.game, boardScrollY: window.scrollY };
        void saveSession(app.game).catch(() => {
          app.pendingSave = app.game;
          app.error = 'تعذر حفظ موضع اللوحة. أعد المحاولة.';
        });
      }, BOARD_SCROLL_SAVE_DELAY_MS);
    };
    window.addEventListener('scroll', handler, { passive: true });
    return () => {
      clearTimeout(checkpointTimer);
      window.removeEventListener('scroll', handler);
    };
  });
}
