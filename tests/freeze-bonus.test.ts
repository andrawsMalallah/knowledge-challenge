import test from 'node:test';
import assert from 'node:assert/strict';
import { additionalDelta, togglePower } from '../src/engine/lifelines.ts';
import { beginCorrection, confirmCorrection, confirmScoring, setCorrectionOutcome } from '../src/engine/correction.ts';
import { freezeCanTrigger, freezeMeter, freezeStatus, opponentAnswerCount } from '../src/engine/freezeBonus.ts';
import type { FreezeThreshold } from '../src/config/gameConfig.ts';
import type { Difficulty, Outcome, Power, Session, TeamId, Tier } from '../src/types/game.ts';

/** A scoring-phase session on team A's tile `normal/general/mixed/1`, with one more unplayed tile per team. */
function frozenScoringSession(points: Tier, { frozen = true, power, powerTeam }: { frozen?: boolean; power?: Power; powerTeam?: TeamId } = {}): Session {
  const difficultyLevel: Difficulty = points === 200 ? 1 : points === 400 ? 3 : 4;
  const question = (id: number) => ({ id: `normal/general/mixed/${id}`, categoryId: 'general/mixed', points,
    difficultyLevel, question: 'سؤال اختباري', answer: 'إجابة اختبارية' });
  return {
    version: 1, phase: 'scoring', turn: 'A', timerEnabled: false, tieLimit: 5,
    categories: [{ id: 'general/mixed', name: 'عام' }],
    teams: {
      A: { id: 'A', name: 'الفريق الأول', color: '#2563EB', score: 1000, used: [] },
      B: { id: 'B', name: 'الفريق الثاني', color: '#DC2626', score: 500, used: [] }
    },
    tiles: [
      { question: question(1), owner: 'A', completed: false, ...(frozen ? { frozen: true as const } : {}) },
      { question: question(2), owner: 'A', completed: false },
      { question: question(3), owner: 'B', completed: false }
    ],
    activeId: question(1).id, activePower: power, activePowerTeam: powerTeam
  };
}

test('frozen tile without a power: the owner gains nothing, the other team scores normally', () => {
  const game = frozenScoringSession(400);
  assert.deepEqual(additionalDelta(game, 400, 'A'), { A: 0, B: 0 });
  assert.deepEqual(additionalDelta(game, 400, 'B'), { A: 0, B: 400 });
  assert.deepEqual(additionalDelta(game, 400, 'neither'), { A: 0, B: 0 });
});

test('an unfrozen tile keeps normal scoring', () => {
  assert.deepEqual(additionalDelta(frozenScoringSession(400, { frozen: false }), 400, 'A'), { A: 400, B: 0 });
});

test('Risk on a frozen tile: a correct answer earns 0, a wrong one still costs the points', () => {
  const game = frozenScoringSession(600, { power: 'risk', powerTeam: 'A' });
  assert.deepEqual(additionalDelta(game, 600, 'A'), { A: 0, B: 0 });
  assert.deepEqual(additionalDelta(game, 600, 'neither'), { A: -600, B: 0 });
  assert.deepEqual(additionalDelta(game, 600, 'B'), { A: -600, B: 600 });
});

test('Gift on a frozen 600: the owner earns nothing, the opponent keeps its prepaid 200', () => {
  // togglePower already paid B its 200, so the remaining delta on a correct owner answer is zero for both.
  const game = togglePower({ ...frozenScoringSession(600), phase: 'board', activeId: undefined }, 'gift', 'A');
  const scoring = { ...game, phase: 'scoring' as const, activeId: 'normal/general/mixed/1' };
  assert.equal(scoring.teams.B.score, 700);
  assert.deepEqual(additionalDelta(scoring, 600, 'A'), { A: 0, B: 0 });
  assert.deepEqual(additionalDelta(scoring, 600, 'B'), { A: 0, B: 600 });
});

test('Steal on a frozen tile: the stealing team scores, the owner\'s recovery earns nothing', () => {
  const game = frozenScoringSession(200, { power: 'steal', powerTeam: 'B' });
  assert.deepEqual(additionalDelta(game, 200, 'B'), { A: 0, B: 200 });
  assert.deepEqual(additionalDelta(game, 200, 'A'), { A: 0, B: 0 });
});

test('Lock out and Two answers on a frozen tile: a correct owner answer earns nothing', () => {
  for (const power of ['lockout', 'two-answers'] as const) {
    assert.deepEqual(additionalDelta(frozenScoringSession(400, { power, powerTeam: 'A' }), 400, 'A'), { A: 0, B: 0 });
  }
});

/** A board with five 200-point questions per team: A owns a1–a5, B owns b1–b5. */
function boardSession(freezeThreshold: FreezeThreshold | 'off' = 3): Session {
  const tile = (owner: TeamId, index: number) => ({ owner, completed: false, question: {
    id: `${owner.toLowerCase()}${index}`, categoryId: 'general/mixed', points: 200 as const, difficultyLevel: 1 as const,
    question: 'سؤال اختباري', answer: 'إجابة اختبارية' } });
  return {
    version: 1, phase: 'board', turn: 'A', timerEnabled: false, tieLimit: 5,
    categories: [{ id: 'general/mixed', name: 'عام' }],
    teams: {
      A: { id: 'A', name: 'الفريق الأول', color: '#2563EB', score: 0, used: [] },
      B: { id: 'B', name: 'الفريق الثاني', color: '#DC2626', score: 0, used: [] }
    },
    tiles: [1, 2, 3, 4, 5].flatMap(index => [tile('A', index), tile('B', index)]),
    ...(freezeThreshold === 'off' ? {} : { freezeThreshold })
  };
}

/** Plays one question from the board: its owner has the turn, and the host confirms `outcome`. */
function play(game: Session, questionId: string, outcome: Outcome,
  { random = () => 0, steal = false }: { random?: () => number; steal?: boolean } = {}): Session {
  const owner = game.tiles.find(tile => tile.question.id === questionId)!.owner;
  const stealer = owner === 'A' ? 'B' : 'A';
  return confirmScoring({ ...game, phase: 'scoring', turn: owner, activeId: questionId,
    ...(steal ? { activePower: 'steal' as const, activePowerTeam: stealer } : {}) }, outcome, random);
}

function correct(game: Session, outcome: Outcome, random: () => number = () => 0): Session {
  return confirmCorrection(setCorrectionOutcome(beginCorrection(game), outcome), random);
}

const frozenIds = (game: Session) => game.tiles.filter(tile => tile.frozen).map(tile => tile.question.id);

test('the third correct answer on the other team\'s questions freezes a random unplayed question of theirs', () => {
  let game = play(play(boardSession(), 'b1', 'A'), 'b2', 'A');
  assert.equal(opponentAnswerCount(game, 'A'), 2);
  assert.deepEqual(frozenIds(game), []);
  // Unplayed B questions are b4 and b5; random 0.5 picks the second of them.
  game = play(game, 'b3', 'A', { random: () => 0.5 });
  assert.deepEqual(frozenIds(game), ['b5']);
  assert.equal(game.lastRecord?.frozeQuestionId, 'b5');
  assert.equal(game.history?.at(-1)?.frozeQuestionId, 'b5');
  assert.deepEqual(freezeStatus(game, 'A'), { count: 3, earned: true, frozenQuestionId: 'b5', lost: false, played: false });
});

test('the bonus is earned once: a fourth answer and playing the frozen question freeze nothing new', () => {
  let game = play(play(play(boardSession(), 'b1', 'A'), 'b2', 'A'), 'b3', 'A', { random: () => 0.5 });
  game = play(game, 'b4', 'A');
  assert.deepEqual(frozenIds(game), ['b5']);
  game = play(game, 'b5', 'A');
  assert.deepEqual(frozenIds(game), ['b5']);
  assert.equal(freezeStatus(game, 'A').count, 5);
  assert.equal(freezeStatus(game, 'A').frozenQuestionId, 'b5');
});

test('correct answers on your own questions do not count', () => {
  const game = play(play(play(boardSession(), 'a1', 'A'), 'a2', 'A'), 'a3', 'A');
  assert.equal(opponentAnswerCount(game, 'A'), 0);
  assert.deepEqual(frozenIds(game), []);
});

test('a successful Steal counts toward the bonus', () => {
  const game = play(play(play(boardSession(), 'b1', 'A', { steal: true }), 'b2', 'A', { steal: true }), 'b3', 'A', { steal: true });
  assert.deepEqual(frozenIds(game), ['b4']);
});

test('the bonus is lost when the other team has no unplayed question left', () => {
  let game = play(play(boardSession(), 'b1', 'A'), 'b2', 'A');
  game = play(play(game, 'b4', 'B'), 'b5', 'B');
  game = play(game, 'b3', 'A');
  assert.deepEqual(frozenIds(game), []);
  assert.equal(game.lastRecord?.frozeQuestionId, undefined);
  assert.deepEqual(freezeStatus(game, 'A'), { count: 3, earned: false, frozenQuestionId: undefined, lost: true, played: false });
});

test('correcting the third answer to "neither" removes the freeze', () => {
  let game = play(play(play(boardSession(), 'b1', 'A'), 'b2', 'A'), 'b3', 'A', { random: () => 0.5 });
  game = correct(game, 'neither');
  assert.deepEqual(frozenIds(game), []);
  assert.equal(game.lastRecord?.frozeQuestionId, undefined);
  assert.equal(game.history?.at(-1)?.frozeQuestionId, undefined);
  assert.deepEqual(freezeStatus(game, 'A'), { count: 2, earned: false, frozenQuestionId: undefined, lost: false, played: false });
});

test('a correction that changes nothing never moves the frozen question', () => {
  const scored = play(play(play(boardSession(), 'b1', 'A'), 'b2', 'A'), 'b3', 'A', { random: () => 0.5 });
  for (const seed of [0, 0.2, 0.4, 0.6, 0.99]) {
    const corrected = correct(scored, 'A', () => seed);
    assert.deepEqual(frozenIds(corrected), ['b5']);
    assert.equal(corrected.lastRecord?.frozeQuestionId, 'b5');
  }
});

test('a correction that newly reaches the threshold freezes a question then', () => {
  let game = play(play(play(boardSession(), 'b1', 'A'), 'b2', 'A'), 'b3', 'neither');
  assert.deepEqual(frozenIds(game), []);
  game = correct(game, 'A', () => 0.99);
  assert.deepEqual(frozenIds(game), ['b5']);
  assert.equal(game.lastRecord?.frozeQuestionId, 'b5');
});

test('both teams can each earn one freeze', () => {
  let game = play(play(play(boardSession(), 'b1', 'A'), 'b2', 'A'), 'b3', 'A');
  game = play(play(play(game, 'a1', 'B'), 'a2', 'B'), 'a3', 'B', { random: () => 0.99 });
  assert.deepEqual(frozenIds(game), ['b4', 'a5']);
  assert.equal(freezeStatus(game, 'A').frozenQuestionId, 'b4');
  assert.equal(freezeStatus(game, 'B').frozenQuestionId, 'a5');
});

test('a frozen question keeps paying its owner nothing after a correction', () => {
  let game = play(play(play(boardSession(), 'b1', 'A'), 'b2', 'A'), 'b3', 'A', { random: () => 0.5 });
  const before = game.teams.B.score;
  game = play(game, 'b5', 'B');
  assert.equal(game.teams.B.score, before);
  game = correct(game, 'B');
  assert.equal(game.teams.B.score, before);
  game = correct(game, 'A');
  assert.equal(game.teams.A.score, 800);
});

test('with a threshold of 4, the third answer freezes nothing and the fourth does', () => {
  let game = play(play(play(boardSession(4), 'b1', 'A'), 'b2', 'A'), 'b3', 'A');
  assert.deepEqual(frozenIds(game), []);
  game = play(game, 'b4', 'A');
  assert.deepEqual(frozenIds(game), ['b5']);
});

test('with the bonus off (no threshold, as in older saves) nothing ever freezes', () => {
  let game = boardSession('off');
  for (const id of ['b1', 'b2', 'b3', 'b4']) game = play(game, id, 'A');
  assert.deepEqual(frozenIds(game), []);
  assert.deepEqual(freezeStatus(game, 'A'), { count: 4, earned: false, frozenQuestionId: undefined, lost: false, played: false });
});

test('the frozen question counts as played once it is scored, whatever the result', () => {
  for (const outcome of ['A', 'B', 'neither'] as const) {
    let game = play(play(play(boardSession(), 'b1', 'A'), 'b2', 'A'), 'b3', 'A', { random: () => 0.5 });
    game = play(game, 'b4', 'A');
    assert.equal(freezeStatus(game, 'A').played, false, 'another question does not use the freeze up');
    game = play(game, 'b5', outcome);
    assert.equal(freezeStatus(game, 'A').played, true);
    assert.equal(freezeStatus(game, 'B').played, false);
  }
});

test('a threshold is only offered when the other team still has a question left to freeze', () => {
  // Two categories give each team six questions: answering all six leaves nothing to freeze.
  assert.equal(freezeCanTrigger(5, 2), true);
  assert.equal(freezeCanTrigger(6, 2), false);
  for (const categoryCount of [4, 6, 8, 10]) assert.equal(freezeCanTrigger(6, categoryCount), true);
});

test('a team card fills one slot for each of the other team\'s correct answers, then all once frozen', () => {
  let game = boardSession(4);
  // The slots on A's card are the threat against A: B's correct answers on A's questions fill them.
  assert.deepEqual(freezeMeter(game, 'A'), { filled: 0, total: 4 });
  game = play(play(game, 'a1', 'B'), 'a2', 'B');
  assert.deepEqual(freezeMeter(game, 'A'), { filled: 2, total: 4 });
  assert.deepEqual(freezeMeter(game, 'B'), { filled: 0, total: 4 });
  game = play(play(game, 'a3', 'B'), 'a4', 'B');
  assert.deepEqual(freezeMeter(game, 'A'), { filled: 4, total: 4 });
  // Once the frozen question is played there is nothing left to warn about.
  assert.equal(freezeMeter(play(game, 'a5', 'B'), 'A'), undefined);
  assert.equal(freezeMeter(boardSession('off'), 'A'), undefined);
});
