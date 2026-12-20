import test from 'node:test';
import assert from 'node:assert/strict';
import type { Session } from '../src/types/game.ts';

// tabControl opens a BroadcastChannel at load, which would keep the test process alive.
(globalThis as { BroadcastChannel?: unknown }).BroadcastChannel = undefined;
const { exportBackup, parseBackup } = await import('../src/services/backup.ts');
const { createTieState } = await import('../src/engine/tiebreaker.ts');

const CATEGORY_IDS = ['general/one', 'general/two', 'general/three', 'general/four'];

function textOnlySession(): Session {
  const difficultyFor = { 200: 1, 400: 3, 600: 4 } as const;
  return {
    version: 1, phase: 'board', turn: 'B', timerEnabled: false, tieLimit: 1,
    teams: {
      A: { id: 'A', name: 'الفريق الأول', color: '#2563EB', score: 400, used: ['risk'] },
      B: { id: 'B', name: 'الفريق الثاني', color: '#DC2626', score: -200, used: [] }
    },
    categories: CATEGORY_IDS.map(id => ({ id, name: 'تصنيف' })),
    tiles: CATEGORY_IDS.flatMap((categoryId, categoryIndex) => ([200, 400, 600] as const).flatMap(points =>
      (['A', 'B'] as const).map(owner => ({
        question: { id: `normal/${categoryIndex}/${points}/${owner}`, categoryId, points, difficultyLevel: difficultyFor[points], question: 'سؤال', answer: 'إجابة' },
        owner, completed: false
      })))),
    tie: createTieState([{ id: 'tie/1', difficultyLevel: 4, question: 'فاصل', answer: 'ج' }, { id: 'tie/2', difficultyLevel: 5, question: 'فاصل', answer: 'ج' }], 1, 'A')
  };
}

test('a version-2 backup round-trips the session and question history', async () => {
  const session = textOnlySession();
  const history = { version: 1 as const, used: ['tiebreakers/3', 'normal/general/one/12'] };
  const archive = await (await exportBackup(session, history)).arrayBuffer();
  const imported = parseBackup(archive);
  assert.deepEqual(imported.session, JSON.parse(JSON.stringify(session)));
  assert.deepEqual(imported.history, { version: 1, used: ['normal/general/one/12', 'tiebreakers/3'] });
  assert.deepEqual(imported.media, []);
});

test('a damaged archive is rejected with a readable error', async () => {
  const archive = new Uint8Array(await (await exportBackup(textOnlySession(), { version: 1, used: [] })).arrayBuffer());
  assert.throws(() => parseBackup(archive.slice(0, 10).buffer), /حجم النسخة الاحتياطية غير صالح/);
  const corrupted = archive.slice();
  corrupted[corrupted.length - 30] ^= 0xff;
  assert.throws(() => parseBackup(corrupted.buffer));
});
