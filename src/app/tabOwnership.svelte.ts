/**
 * Only one tab may edit the game (Web Locks + BroadcastChannel in services/tabControl).
 * This wires that ownership into the app: read-only tabs can request a takeover, and the
 * owning tab hands over only after saving a paused checkpoint.
 */
import { pauseQuestionTimer, restorePausedSession } from '../engine/timerSession';
import { readPreparation, readSession, saveSession } from '../services/storage';
import {
  acquireGameControl, hasGameControl, observeGameControl, onTransferRequest, releaseGameControl, requestGameControl
} from '../services/tabControl';
import type { AppState } from './appState.svelte';

export class TabOwnership {
  takingControl = $state(false);

  constructor(private readonly app: AppState) {
    $effect(() => {
      const unsubscribe = observeGameControl(value => {
        app.controlState = value;
        if (value !== 'owner') app.confirmationModal?.dismiss();
        if (value === 'owner') {
          void readPreparation()
            .then(draft => { app.preparationAvailable = !!draft; })
            .catch(() => { app.error = 'تعذر قراءة تحضير اللعبة'; });
        }
      });
      const unregister = onTransferRequest(async () => {
        if (!hasGameControl()) return;
        if (app.busy || app.pendingSave || app.savingTimer || app.confirmationPending) {
          throw new Error('انتظر اكتمال الحفظ أو التأكيد قبل نقل التحكم');
        }
        app.busy = true;
        try {
          if (app.game) {
            const checkpoint = pauseQuestionTimer(app.game);
            await saveSession(checkpoint);
            app.game = checkpoint;
          }
          releaseGameControl();
        } finally {
          app.busy = false;
        }
      });
      void acquireGameControl();
      return () => {
        unsubscribe();
        unregister();
        releaseGameControl();
      };
    });
  }

  /** Take over from another tab, then reload its last saved (paused) checkpoint. */
  async takeControl(): Promise<void> {
    const app = this.app;
    this.takingControl = true;
    app.error = '';
    try {
      if (!await requestGameControl()) {
        app.error = 'تعذر التحقق من التحكم باللعبة. أعد المحاولة.';
        return;
      }
      const saved = await readSession();
      if (saved) {
        const recovered = restorePausedSession(saved);
        await saveSession(recovered);
        app.game = recovered;
        app.screen = app.screenFor(recovered);
      } else {
        app.game = null;
        app.screen = 'home';
      }
    } catch (cause) {
      app.error = cause instanceof Error ? cause.message : 'تعذر استعادة التحكم';
    } finally {
      this.takingControl = false;
    }
  }
}
