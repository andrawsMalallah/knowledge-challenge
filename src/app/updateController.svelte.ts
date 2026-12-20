/**
 * App updates: a waiting service worker is announced by main.ts through the
 * 'trivia-update' event. The host is asked only on Home, never during play,
 * and "Later" is remembered for that build.
 */
import { pauseQuestionTimer } from '../engine/timerSession';
import { deferredUpdateVersion, deferUpdate, type AppUpdate } from '../services/appUpdates';
import { hasGameControl } from '../services/tabControl';
import type { AppState } from './appState.svelte';

export class UpdateController {
  waitingUpdate = $state.raw<AppUpdate>();
  /** Build version the host postponed with "Later". */
  dismissedVersion = $state(deferredUpdateVersion());
  /** Build version currently being asked about, so the prompt is not shown twice. */
  promptedVersion = $state('');

  constructor(private readonly app: AppState) {
    $effect(() => {
      const handler = (event: Event) => { this.waitingUpdate = (event as CustomEvent<AppUpdate>).detail; };
      window.addEventListener('trivia-update', handler);
      return () => window.removeEventListener('trivia-update', handler);
    });
    $effect(() => {
      const update = this.waitingUpdate;
      if (!update || update.version === this.dismissedVersion || update.version === this.promptedVersion
        || app.screen !== 'home' || app.controlState !== 'owner' || app.busy || app.pendingSave
        || app.confirmationPending || !app.confirmationModal) return;
      this.promptedVersion = update.version;
      void this.applyUpdate(update);
    });
  }

  private async applyUpdate(update: AppUpdate): Promise<void> {
    const app = this.app;
    const accepted = await app.requestConfirmation({
      title: 'تحديث جديد متاح',
      message: 'يتوفر إصدار جديد من التطبيق. سيتم حفظ تقدمك ثم إعادة تحميل التطبيق.',
      confirmLabel: 'تحديث الآن',
      cancelLabel: 'لاحقًا'
    });
    if (!accepted) {
      // Remember "Later" only when the host really answered on Home; otherwise ask again.
      if (hasGameControl() && app.screen === 'home' && !app.pendingSave) {
        this.dismissedVersion = update.version;
        deferUpdate(update.version);
      } else this.promptedVersion = '';
      return;
    }
    if (this.waitingUpdate?.worker !== update.worker || update.worker.state !== 'installed') return;
    if (app.game && !await app.persist(pauseQuestionTimer(app.game))) {
      this.promptedVersion = '';
      return;
    }
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    update.worker.postMessage({ type: 'ACTIVATE_UPDATE' });
  }
}
