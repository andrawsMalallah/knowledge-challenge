import test from 'node:test';
import assert from 'node:assert/strict';
import type { Session, TieQuestion } from '../src/types/game.ts';

import { validateSession } from '../src/services/sessionValidation.ts';
import { beginTie, createTieState, endTieAsDraw, openTieQuestion } from '../src/engine/tiebreaker.ts';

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

test('accepts two and ten categories, and rejects odd or larger counts', () => {
  const withCategories = (count: number): Session => {
    const session = boardSession();
    const template = session.tiles.filter(tile => tile.question.categoryId === CATEGORY_IDS[0]);
    const ids = Array.from({ length: count }, (_unused, index) => `general/extra-${index}`);
    return { ...session, categories: ids.map(id => ({ id, name: 'تصنيف' })),
      tiles: ids.flatMap(id => template.map(tile => ({ ...tile,
        question: { ...tile.question, id: `${id}/${tile.question.id}`, categoryId: id } }))) };
  };
  for (const count of [2, 10]) assert.doesNotThrow(() => validateSession(withCategories(count)));
  for (const count of [1, 3, 12]) assert.throws(() => validateSession(withCategories(count)), /التصنيفات/);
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

/** Team B's 200 (tiles[1]) answered by A in the rebound, which earned A the freeze on B's 400 (tiles[3]). */
function frozenBoardSession(frozeQuestionIndex = 3): Session {
  const session = boardSession();
  session.freezeThreshold = 3;
  session.tiles[1] = { ...session.tiles[1], completed: true, outcome: 'A' };
  session.tiles[3] = { ...session.tiles[3], frozen: true };
  session.history = [{ questionId: session.tiles[1].question.id, outcome: 'A', before: { A: 0, B: 0 }, after: { A: 200, B: 0 },
    turnBefore: 'B', corrected: false, frozeQuestionId: session.tiles[frozeQuestionIndex].question.id }];
  return session;
}

test('accepts one frozen question per team, with the record that froze it', () => {
  const session = frozenBoardSession();
  // Team B answered team A's 400 (tiles[2]) in the rebound, which froze team A's 200 (tiles[0]).
  session.tiles[2] = { ...session.tiles[2], completed: true, outcome: 'B' };
  session.tiles[0] = { ...session.tiles[0], frozen: true };
  session.history = [...session.history!, { questionId: session.tiles[2].question.id, outcome: 'B', before: { A: 200, B: 0 },
    after: { A: 200, B: 400 }, turnBefore: 'A', corrected: false, frozeQuestionId: session.tiles[0].question.id }];
  assert.doesNotThrow(() => validateSession(session));
});

test('rejects a frozen question that no record froze, or in a match without the freeze bonus', () => {
  const orphan = frozenBoardSession();
  orphan.tiles[0] = { ...orphan.tiles[0], frozen: true };
  assert.throws(() => validateSession(orphan), /سؤال مجمّد/);
  const bonusOff = frozenBoardSession();
  bonusOff.freezeThreshold = undefined;
  assert.throws(() => validateSession(bonusOff), /سؤال مجمّد/);
});

test('rejects an active power its team did not draft', () => {
  const drafted = withTeamA({ powers: ['risk', 'gift', 'steal'] });
  assert.doesNotThrow(() => validateSession({ ...drafted, activePower: 'risk', activePowerTeam: 'A' }));
  assert.throws(() => validateSession({ ...drafted, activePower: 'lockout', activePowerTeam: 'A' }), /القوة الخاصة/);
  const legacy = withTeamA({ powers: undefined });
  assert.throws(() => validateSession({ ...legacy, activePower: 'two-answers', activePowerTeam: 'A' }), /القوة الخاصة/);
});

test('accepts an old session with no history, no frozen questions and no threshold', () => {
  const session = boardSession();
  assert.equal(session.history, undefined);
  assert.equal(session.freezeThreshold, undefined);
  assert.doesNotThrow(() => validateSession(session));
});

test('rejects two frozen questions owned by the same team', () => {
  const session = frozenBoardSession();
  session.tiles[5] = { ...session.tiles[5], frozen: true };
  assert.throws(() => validateSession(session), /سؤال مجمّد/);
});

test('rejects a frozen mark other than true', () => {
  for (const frozen of [false, 'yes', 1]) {
    const session = boardSession();
    session.tiles[0] = { ...session.tiles[0], frozen } as unknown as Session['tiles'][number];
    assert.throws(() => validateSession(session), /سؤال مجمّد/);
  }
});

test('rejects a record whose frozen question is not frozen, or belongs to the team that earned it', () => {
  assert.throws(() => validateSession(frozenBoardSession(5)), /سجل النقاط/);
  const ownQuestion = frozenBoardSession(2);
  ownQuestion.tiles[2] = { ...ownQuestion.tiles[2], frozen: true };
  assert.throws(() => validateSession(ownQuestion), /سجل النقاط/);
  const noOne = frozenBoardSession();
  noOne.history![0] = { ...noOne.history![0], outcome: 'neither', after: { A: 0, B: 0 } };
  noOne.tiles[1] = { ...noOne.tiles[1], outcome: 'neither' };
  assert.throws(() => validateSession(noOne), /سجل النقاط/);
});

test('accepts freeze thresholds 3, 4, 5 and 6 and rejects anything else', () => {
  for (const freezeThreshold of [3, 4, 5, 6] as const) assert.doesNotThrow(() => validateSession({ ...boardSession(), freezeThreshold }));
  for (const freezeThreshold of [2, 7, 'off', '3']) {
    assert.throws(() => validateSession({ ...boardSession(), freezeThreshold } as unknown as Session), /مكافأة التجميد/);
  }
});

test('accepts a tiebreaker ended as a draw, with or without an open question', () => {
  const completed = boardSession();
  const tied: Session = { ...completed, phase: 'tie-intro', tiles: completed.tiles.map((tile) => ({ ...tile, completed: true, outcome: 'neither' })) };
  assert.doesNotThrow(() => validateSession(endTieAsDraw(tied)));
  assert.doesNotThrow(() => validateSession(endTieAsDraw(openTieQuestion(beginTie(tied, () => 0)))));
});
