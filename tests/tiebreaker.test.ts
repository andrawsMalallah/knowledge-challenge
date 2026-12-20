import test from 'node:test';
import assert from 'node:assert/strict';
import { beginTie, createTieState, endTieAsDraw, openTieQuestion, resumeEarlyDraw } from '../src/engine/tiebreaker.ts';
import { canCorrectTieFromResult } from '../src/engine/sessionQueries.ts';
import type { Session, TieQuestion } from '../src/types/game.ts';

const pool: TieQuestion[] = Array.from({ length: 6 }, (_, index) => ({
  id: `tie/${index}`, difficultyLevel: 4, question: `سؤال فاصل ${index}`, answer: 'إجابة'
} as TieQuestion));

function tiedSession(): Session {
  return {
    version: 1, phase: 'tie-intro', turn: 'A', timerEnabled: true, tieLimit: 3,
    categories: [], tiles: [],
    teams: {
      A: { id: 'A', name: 'الأول', color: '#2563EB', score: 800, used: [] },
      B: { id: 'B', name: 'الثاني', color: '#DC2626', score: 800, used: [] }
    },
    tie: createTieState(pool, 3, 'B')
  };
}

test('ending a tiebreaker as a draw shows a draw result and keeps the match resumable', () => {
  for (const start of ['tie-intro', 'tie-ready'] as const) {
    const game = start === 'tie-intro' ? tiedSession() : beginTie(tiedSession(), () => 0);
    const drawn = endTieAsDraw(game);
    assert.equal(drawn.phase, 'result');
    assert.equal(drawn.result, 'neither');
    assert.equal(drawn.tie?.earlyDraw, true);
    assert.equal(canCorrectTieFromResult(drawn.tie), false);
    const resumed = resumeEarlyDraw(drawn);
    // Resuming returns to where the draw was called.
    assert.equal(resumed.phase, start);
    assert.equal(resumed.result, undefined);
    assert.equal(resumed.tie?.earlyDraw, false);
  }
});

test('a draw called during an open tiebreaker question keeps that question and its paused time', () => {
  const open = openTieQuestion(beginTie(tiedSession(), () => 0));
  const running: Session = { ...open, timer: { ...open.timer!, remainingMs: 42_000, paused: false } };
  const drawn = endTieAsDraw(running);
  assert.equal(drawn.timer, undefined);
  assert.equal(drawn.tie?.pending?.index, 0);
  assert.equal(drawn.tie?.pending?.timer?.remainingMs, 42_000);
  assert.equal(drawn.tie?.pending?.timer?.paused, true);
  const reopened = openTieQuestion(resumeEarlyDraw(drawn));
  assert.equal(reopened.phase, 'tie-question');
  assert.equal(reopened.timer?.remainingMs, 42_000);
});

test('only a tiebreaker in progress can end as a draw', () => {
  assert.throws(() => endTieAsDraw({ ...tiedSession(), phase: 'board' }));
  assert.throws(() => endTieAsDraw({ ...tiedSession(), tie: undefined }));
});

test('a draw called on the tiebreaker intro resumes on the intro, so the starting team is still drawn at random', () => {
  const resumed = resumeEarlyDraw(endTieAsDraw(tiedSession()));
  assert.equal(resumed.phase, 'tie-intro');
  assert.equal(resumed.tie?.status, 'intro');
  assert.equal(beginTie(resumed, () => 0.9).tie?.first, 'B');
  assert.equal(beginTie(resumed, () => 0.1).tie?.first, 'A');
});
