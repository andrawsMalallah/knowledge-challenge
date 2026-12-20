/**
 * Game preparation: downloads/caches everything a new match needs so it can be
 * played offline, then saves it as the active game. An interrupted preparation
 * is kept in storage and can be resumed or canceled from Home.
 */
import { SERVICE_WORKER_READY_TIMEOUT_MS } from '../config/gameConfig';
import { prepareGameAssets } from '../services/preparation';
import { clearPreparation, pruneUnusedMedia, readPreparation, readSession } from '../services/storage';
import type { Session } from '../types/game';
import type { AppState } from './appState.svelte';

export class PreparationController {
  /** Progress line shown while preparing, e.g. "label: 3 / 10". */
  message = $state('');
  /** Present only while a preparation is running; aborting it cancels the download. */
  abortController = $state.raw<AbortController>();

  constructor(private readonly app: AppState) {}

  async completePreparation(next: Session): Promise<void> {
    const app = this.app;
    this.abortController = new AbortController();
    app.busy = true;
    try {
      if (import.meta.env.PROD) await waitForServiceWorker();
      await prepareGameAssets(next.tiles.map(tile => tile.question), next.tie!.questions, progress => {
        this.message = `${progress.label}: ${progress.completed} / ${progress.total}`;
      }, next.categories, this.abortController.signal);
      // A confirmation opened during preparation (e.g. cancel) must finish before saving.
      await app.confirmationFinished;
      this.abortController.signal.throwIfAborted();
      if (await app.persist(next)) {
        app.screen = 'board';
        await clearPreparation().catch(() => undefined);
        app.preparationAvailable = false;
        void pruneUnusedMedia().catch(() => undefined);
      }
    } finally {
      app.busy = false;
      this.message = '';
      this.abortController = undefined;
    }
  }

  async continuePreparation(): Promise<void> {
    const app = this.app;
    if (app.busy) return;
    try {
      const next = await readPreparation();
      if (!next) return;
      const current = await readSession();
      if (current && !await app.requestConfirmation({
        title: 'استكمال التحضير',
        message: 'هل تريد استبدال اللعبة المحفوظة بعد إكمال التحضير؟',
        confirmLabel: 'استكمال واستبدال'
      })) return;
      await this.completePreparation(next);
    } catch (cause) {
      app.error = errorMessage(cause, 'تعذر متابعة التحضير');
    }
  }

  async cancelPreparation(): Promise<void> {
    const app = this.app;
    const confirmed = await app.requestConfirmation({
      title: 'إلغاء التحضير',
      message: 'إلغاء التحضير مع الاحتفاظ باللعبة السابقة؟',
      confirmLabel: 'إلغاء التحضير',
      cancelLabel: 'متابعة التحضير'
    }, () => this.abortController?.abort());
    if (!confirmed) return;
    this.abortController?.abort();
    await clearPreparation();
    app.preparationAvailable = false;
    this.message = '';
    app.screen = 'home';
  }
}

/** Offline play needs the service worker; give up after a timeout instead of hanging. */
async function waitForServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator)) throw new Error('هذا المتصفح لا يدعم تجهيز اللعب دون اتصال');
  let timeout: ReturnType<typeof setTimeout>;
  try {
    await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => reject(new Error('تعذر تجهيز التطبيق دون اتصال. أعد المحاولة.')), SERVICE_WORKER_READY_TIMEOUT_MS);
    })]);
  } finally {
    clearTimeout(timeout!);
  }
}

/** A canceled preparation is not an error worth showing; anything else shows its message. */
export function errorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof DOMException && cause.name === 'AbortError') return '';
  return cause instanceof Error ? cause.message : fallback;
}
