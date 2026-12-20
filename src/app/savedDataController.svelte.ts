/**
 * Everything the host does with stored data from Home and the navbar: the saved-game
 * summary, deleting the saved game, ZIP backups, and the used-question history.
 */
import { MAX_HISTORY_FILE_BYTES } from '../config/gameConfig';
import { pauseQuestionTimer, restorePausedSession } from '../engine/timerSession';
import { exportBackup, parseBackup } from '../services/backup';
import { downloadBlob } from '../services/download';
import { formatNumber } from '../services/formatting';
import { validateImageBlob } from '../services/imageValidation';
import { parseQuestionHistory } from '../services/questionHistory.mjs';
import {
  clearQuestionHistory, deleteSavedGames, installImportedSession, mergeQuestionHistory, pruneUnusedMedia,
  readQuestionHistory, readSession, saveSession
} from '../services/storage';
import { hasGameControl } from '../services/tabControl';
import type { Session } from '../types/game';
import type { AppState } from './appState.svelte';

function teamsLabel(session: Session): string {
  return `${session.teams.A.name} × ${session.teams.B.name}`;
}

export class SavedDataController {
  constructor(private readonly app: AppState) {
    // Refresh the Home summary whenever Home is shown in the controlling tab.
    $effect(() => {
      if (app.screen !== 'home' || app.controlState !== 'owner') return;
      void Promise.all([readSession(), readQuestionHistory()]).then(([saved, history]) => {
        app.savedSummary = saved ? teamsLabel(saved) : '';
        app.savedProgress = saved
          ? { completed: saved.tiles.filter(tile => tile.completed).length, total: saved.tiles.length }
          : undefined;
        app.setUsedQuestions(history.used);
      }).catch(() => {
        app.error = 'تعذر قراءة اللعبة المحفوظة؛ لن يتم حذفها. استخدم إعادة المحاولة أو استورد نسخة احتياطية.';
      });
    });
  }

  async deleteSavedGame(): Promise<void> {
    const app = this.app;
    if (app.screen !== 'home' || app.busy || !await app.requestConfirmation({
      title: 'حذف اللعبة المحفوظة',
      message: 'هل تريد حذف اللعبة المحفوظة وأي تحضير غير مكتمل؟ لا يمكن التراجع عن الحذف. ستبقى أسماء الفرق والإعدادات محفوظة.',
      confirmLabel: 'حذف اللعبة',
      danger: true
    })) return;
    app.busy = true;
    app.error = '';
    try {
      await deleteSavedGames();
      app.game = null;
      app.savedSummary = '';
      app.savedProgress = undefined;
      app.preparationAvailable = false;
      app.selectedOutcome = undefined;
    } catch {
      app.error = 'تعذر حذف اللعبة المحفوظة. أعد المحاولة.';
    } finally {
      app.busy = false;
    }
  }

  async resetQuestionHistory(): Promise<void> {
    const app = this.app;
    if (app.screen !== 'home' || app.busy || !await app.requestConfirmation({
      title: 'إعادة تعيين سجل الأسئلة',
      message: 'ستصبح الأسئلة المستخدمة متاحة من جديد في الألعاب القادمة. لا تتأثر اللعبة المحفوظة الحالية.',
      confirmLabel: 'إعادة التعيين'
    })) return;
    app.busy = true;
    app.error = '';
    try {
      await clearQuestionHistory();
      app.setUsedQuestions([]);
    } catch {
      app.error = 'تعذر إعادة تعيين سجل الأسئلة. أعد المحاولة.';
    } finally {
      app.busy = false;
    }
  }

  async exportQuestionHistory(): Promise<void> {
    const app = this.app;
    if (app.busy || app.screen !== 'home' || !hasGameControl()) return;
    app.busy = true;
    app.error = '';
    try {
      const history = await readQuestionHistory();
      downloadBlob(new Blob([JSON.stringify(history)], { type: 'application/json' }), 'trivia-used-questions.json');
    } catch {
      app.questionHistoryModal?.dismiss();
      app.error = 'تعذر تصدير سجل الأسئلة المستخدمة. أعد المحاولة.';
    } finally {
      app.busy = false;
    }
  }

  /** Imported IDs are added to this browser's history; the saved game is untouched. */
  async importQuestionHistory(file: File): Promise<void> {
    const app = this.app;
    if (app.busy || app.screen !== 'home' || !hasGameControl()) return;
    app.busy = true;
    app.error = '';
    try {
      if (file.size > MAX_HISTORY_FILE_BYTES) throw new Error('ملف سجل الأسئلة كبير جدًا.');
      let imported;
      try {
        imported = parseQuestionHistory(JSON.parse(await file.text()));
      } catch {
        throw new Error('ملف سجل الأسئلة غير صالح.');
      }
      if (!await app.requestConfirmation({
        title: 'استيراد سجل الأسئلة',
        message: `سيتم دمج ${formatNumber(imported.used.length)} سؤالًا من الملف مع السجل الحالي. لن تتأثر اللعبة المحفوظة. هل تريد المتابعة؟`,
        confirmLabel: 'دمج السجل'
      })) return;
      const merged = await mergeQuestionHistory(imported);
      app.setUsedQuestions(merged.used);
    } catch (cause) {
      app.questionHistoryModal?.dismiss();
      // Only our own file-validation messages are shown as-is.
      app.error = cause instanceof Error && cause.message.startsWith('ملف سجل الأسئلة')
        ? cause.message : 'تعذر استيراد سجل الأسئلة. أعد المحاولة.';
    } finally {
      app.busy = false;
    }
  }

  /** Exporting pauses and saves a running timer first, so the backup matches what is on screen. */
  async downloadBackup(): Promise<void> {
    const app = this.app;
    if (app.busy) return;
    app.busy = true;
    app.error = '';
    try {
      let saved: Session | undefined;
      if (app.game) {
        const pausedGame = pauseQuestionTimer(app.game);
        await saveSession(pausedGame);
        app.game = pausedGame;
        saved = pausedGame;
      } else saved = await readSession();
      if (!saved) throw new Error('لا توجد لعبة محفوظة للتصدير');
      const history = await readQuestionHistory();
      downloadBlob(await exportBackup(saved, history), 'trivia-game-backup.zip');
    } catch (cause) {
      app.error = cause instanceof Error ? cause.message : 'تعذر تصدير النسخة الاحتياطية';
    } finally {
      app.busy = false;
    }
  }

  async importBackupFile(event: Event): Promise<void> {
    const app = this.app;
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || app.busy || app.screen !== 'home') return;
    app.busy = true;
    app.error = '';
    try {
      const imported = parseBackup(await file.arrayBuffer());
      for (const item of imported.media) await validateImageBlob(item.blob, item.source);
      let oldLabel = 'لا توجد لعبة';
      try {
        const existing = await readSession();
        if (existing) oldLabel = teamsLabel(existing);
      } catch {
        oldLabel = 'الحفظ الحالي غير قابل للقراءة وسيتم استبداله فقط بموافقتك';
      }
      const newLabel = teamsLabel(imported.session);
      if (!await app.requestConfirmation({
        title: 'استيراد نسخة احتياطية',
        message: `اللعبة الحالية: ${oldLabel}\nالنسخة المستوردة: ${newLabel}\nهل تريد استبدال اللعبة الحالية؟`,
        confirmLabel: 'استيراد واستبدال'
      })) return;
      const restored = restorePausedSession(imported.session);
      await installImportedSession(restored, imported.media, imported.history);
      // Cleanup happens only after replacement is durable. A cleanup error
      // must never turn a successful import into an apparent failed import.
      void pruneUnusedMedia().catch(() => undefined);
      app.game = restored;
      const history = await readQuestionHistory();
      app.setUsedQuestions(history.used);
      app.screen = 'home';
    } catch (cause) {
      app.error = cause instanceof Error ? cause.message : 'تعذر استيراد النسخة الاحتياطية';
    } finally {
      app.busy = false;
      input.value = '';
    }
  }
}
