import test from 'node:test';
import assert from 'node:assert/strict';
import type { Session, TieQuestion } from '../src/types/game.ts';

import { validateSession } from '../src/services/sessionValidation.ts';
import { createTieState } from '../src/engine/tiebreaker.ts';

const CATEGORY_IDS = ['general/one', 'general/two', 'general/three', 'general/four'];

function tieQuestions(count: number): TieQuestion[] {
  return Array.from({ length: count }, (_unused, index) => ({
    id: `tie/${index + 1}`, difficultyLevel: 4, question: `سؤال فاصل ${index + 1}`, answer: 'إجابة'
  }));
}

/** A valid four-category board, used as the base that each test changes in one way. */
function boardSession(): Session {
  const difficultyFor = { 200: 1, 400: 3, 600: 4 } as const;
  const tiles = CATEGORY_IDS.flatMap((categoryId, categoryIndex) =>
    ([200, 400, 600] as const).flatMap((points) => (['A', 'B'] as const).map((owner) => ({
      question: {
        id: `normal/${categoryIndex}/${points}/${owner}`, categoryId, points,
        difficultyLevel: difficultyFor[points], question: 'سؤال اختباري', answer: 'إجابة'
      },
      owner, completed: false
    }))));
  return {
    version: 1, phase: 'board', turn: 'A', timerEnabled: true, tieLimit: 2,
    teams: {
      A: { id: 'A', name: 'الفريق الأول', color: '#2563EB', score: 0, used: [] },
      B: { id: 'B', name: 'الفريق الثاني', color: '#DC2626', score: 0, used: [] }
    },
    categories: CATEGORY_IDS.map((id) => ({ id, name: 'تصنيف' })),
    tiles,
    tie: createTieState(tieQuestions(4), 2, 'A')
  };
}

test('accepts a minimal board-phase session', () => {
  assert.doesNotThrow(() => validateSession(boardSession()));
});

test('accepts the legacy "tiebreaker" phase from older saves', () => {
  assert.doesNotThrow(() => validateSession({ ...boardSession(), phase: 'tiebreaker' }));
});

test('accepts legacy pendingOutcome and explanation fields from older saves', () => {
  const session = boardSession() as Session & { pendingOutcome?: string };
  session.pendingOutcome = 'A';
  session.tiles[0] = { ...session.tiles[0], question: { ...session.tiles[0].question, explanation: 'شرح قديم' } };
  assert.doesNotThrow(() => validateSession(session));
});

test('accepts a sudden-death tie state without a format field', () => {
  const session = { ...boardSession(), tie: createTieState(tieQuestions(2), 2, 'B', false) };
  assert.equal(session.tie.format, undefined);
  assert.doesNotThrow(() => validateSession(session));
});

test('rejects a tie limit above five', () => {
  assert.throws(() => validateSession({ ...boardSession(), tieLimit: 6 }));
});

test('rejects an unknown phase', () => {
  assert.throws(() => validateSession({ ...boardSession(), phase: 'lobby' }));
});

test('rejects duplicate question IDs in the score history', () => {
  const session = boardSession();
  const record = {
    questionId: session.tiles[0].question.id, outcome: 'A' as const,
    before: { A: 0, B: 0 }, after: { A: 200, B: 0 }, turnBefore: 'A' as const, corrected: false
  };
  assert.throws(() => validateSession({ ...session, history: [record, record] }));
});

function withTeamA(change: Record<string, unknown>): Session {
  const session = boardSession();
  return { ...session, teams: { ...session.teams, A: { ...session.teams.A, ...change } } } as Session;
}

test('accepts a drafted set of three powers, including the new ones', () => {
  assert.doesNotThrow(() => validateSession(withTeamA({ powers: ['lockout', 'two-answers', 'risk'], used: ['lockout'] })));
});

test('accepts a team without a drafted set, as older saves have', () => {
  assert.doesNotThrow(() => validateSession(withTeamA({ powers: undefined, used: ['gift'] })));
});

test('rejects a drafted set with an unknown power, a duplicate or the wrong size', () => {
  assert.throws(() => validateSession(withTeamA({ powers: ['risk', 'gift', 'teleport'] })));
  assert.throws(() => validateSession(withTeamA({ powers: ['risk', 'risk', 'gift'] })));
  assert.throws(() => validateSession(withTeamA({ powers: ['risk', 'gift'] })));
  assert.throws(() => validateSession(withTeamA({ powers: ['risk', 'gift', 'steal', 'lockout'] })));
});

test('rejects a used power the team did not draft', () => {
  assert.throws(() => validateSession(withTeamA({ powers: ['risk', 'gift', 'steal'], used: ['lockout'] })));
  assert.throws(() => validateSession(withTeamA({ powers: undefined, used: ['two-answers'] })));
});

test('rejects a Lock out record that pays the other team', () => {
  const session = boardSession();
  const record = {
    questionId: session.tiles[0].question.id, outcome: 'B' as const, power: 'lockout' as const, powerTeam: 'A' as const,
    before: { A: 0, B: 0 }, after: { A: 0, B: 200 }, turnBefore: 'A' as const, corrected: false
  };
  assert.throws(() => validateSession({ ...session, lastRecord: record }));
  assert.doesNotThrow(() => validateSession({ ...session, lastRecord: { ...record, outcome: 'A', after: { A: 200, B: 0 } } }));
});
