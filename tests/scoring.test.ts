import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedOutcomes, opposite, scoreDelta } from '../src/engine/rules.ts';
import { available, teamPowers, togglePower } from '../src/engine/lifelines.ts';
import type { Difficulty, Outcome, Power, Session, TeamId, Tier } from '../src/types/game.ts';
import { confirmScoring, beginCorrection, setCorrectionOutcome, confirmCorrection } from '../src/engine/correction.ts';

function scoringSession(owner: TeamId, points: Tier): Session {
  const difficultyLevel: Difficulty = points === 200 ? 1 : points === 400 ? 3 : 4;
  const question = { id:'normal/general/mixed/1', categoryId:'general/mixed', points,
    difficultyLevel, question:'سؤال اختباري', answer:'إجابة اختباريّة' };
  return {
    version:1, phase:'scoring', turn:owner, timerEnabled:false, tieLimit:5,
    categories:[{id:'general/mixed',name:'عام'}],
    teams:{
      A:{id:'A',name:'الفريق الأول',color:'#2563EB',score:1000,used:owner==='B'?['steal']:[]},
      B:{id:'B',name:'الفريق الثاني',color:'#DC2626',score:500,used:owner==='A'?['steal']:[]}
    },
    tiles:[{question,owner,completed:false},{question:{...question,id:'normal/general/mixed/2'},owner:opposite(owner),completed:false}],
    activeId:question.id, activePower:'steal', activePowerTeam:opposite(owner)
  };
}

for (const owner of ['A','B'] as const) {
  for (const points of [200,400,600] as const) {
    test(`Steal on team ${owner}'s ${points}-point tile scores all outcomes correctly`, () => {
      const stealingTeam = opposite(owner);
      for (const outcome of [owner,stealingTeam,'neither'] as Outcome[]) {
        const expected = {A:0,B:0};
        if (outcome !== 'neither') expected[outcome] = points + (outcome === owner ? 200 : 0);
        assert.deepEqual(scoreDelta(points,owner,outcome,'steal',stealingTeam),expected);
        const before = scoringSession(owner,points);
        const after = confirmScoring(before,outcome);
        assert.equal(after.teams.A.score,before.teams.A.score+expected.A);
        assert.equal(after.teams.B.score,before.teams.B.score+expected.B);
        assert.equal(after.turn,stealingTeam);
        assert.equal(after.tiles[0].owner,owner);
        assert.equal(after.tiles[0].completed,true);
        assert.equal(after.activePower,undefined);
        assert.deepEqual(before.teams[stealingTeam].used,after.teams[stealingTeam].used);
      }
    });

    test(`Steal corrections on team ${owner}'s ${points}-point tile recalculate without accumulating bonuses`, () => {
      const initial = scoringSession(owner,points);
      let scored = confirmScoring(initial,opposite(owner));
      for (const outcome of [owner,owner,'neither',opposite(owner),owner] as Outcome[]) {
        scored = confirmCorrection(setCorrectionOutcome(beginCorrection(scored),outcome));
        const expected = confirmScoring(initial,outcome);
        assert.deepEqual(scored.teams,expected.teams);
        assert.deepEqual(scored.lastRecord?.after,expected.lastRecord?.after);
        assert.deepEqual(scored.history?.[0].after,expected.lastRecord?.after);
      }
    });
  }
}

test('normal scoring, Risk and Gift keep their existing rewards and penalties', () => {
  for (const owner of ['A','B'] as const) {
    const opponent = opposite(owner);
    for (const points of [200,400,600] as const) {
      const normal = {A:0,B:0}; normal[owner] = points;
      assert.deepEqual(scoreDelta(points,owner,owner),normal);
      const opponentNormal = {A:0,B:0}; opponentNormal[opponent] = points;
      assert.deepEqual(scoreDelta(points,owner,opponent),opponentNormal);
      assert.deepEqual(scoreDelta(points,owner,'neither'),{A:0,B:0});
      const riskWin = {A:0,B:0}; riskWin[owner] = points*2;
      assert.deepEqual(scoreDelta(points,owner,owner,'risk',owner),riskWin);
      const riskLoss = {A:0,B:0}; riskLoss[owner] = -points; riskLoss[opponent] = points;
      assert.deepEqual(scoreDelta(points,owner,opponent,'risk',owner),riskLoss);
    }
    const giftWin = {A:0,B:0}; giftWin[owner] = 1200; giftWin[opponent] = 200;
    assert.deepEqual(scoreDelta(600,owner,owner,'gift',owner),giftWin);
    const giftLoss = {A:0,B:0}; giftLoss[opponent] = 800;
    assert.deepEqual(scoreDelta(600,owner,opponent,'gift',owner),giftLoss);
  }
});

// ---- Five powers: drafted sets, Lock out and Two answers --------------------------

function boardWithPowers(powersA: Power[] | undefined, powersB: Power[] | undefined): Session {
  const base = scoringSession('A', 600);
  return { ...base, phase: 'board', activeId: undefined, activePower: undefined, activePowerTeam: undefined,
    teams: { A: { ...base.teams.A, used: [], powers: powersA }, B: { ...base.teams.B, used: [], powers: powersB } } };
}

test('Lock out pays only the locked team', () => {
  assert.deepEqual(scoreDelta(400, 'A', 'A', 'lockout', 'A'), { A: 400, B: 0 });
  assert.deepEqual(scoreDelta(400, 'A', 'neither', 'lockout', 'A'), { A: 0, B: 0 });
});

test('Lock out rejects the other team as an outcome when scoring and correcting', () => {
  const locked: Session = { ...scoringSession('A', 400), activePower: 'lockout', activePowerTeam: 'A' };
  assert.throws(() => confirmScoring(locked, 'B'));
  const scored = confirmScoring(locked, 'neither');
  assert.equal(scored.lastRecord?.power, 'lockout');
  assert.throws(() => setCorrectionOutcome(beginCorrection(scored), 'B'));
  assert.equal(setCorrectionOutcome(beginCorrection(scored), 'A').correction?.selected, 'A');
});

test('allowedOutcomes limits Lock out to the locked team or no one', () => {
  assert.deepEqual(allowedOutcomes('lockout', 'B'), ['B', 'neither']);
  assert.deepEqual(allowedOutcomes('risk', 'A'), ['A', 'B', 'neither']);
  assert.deepEqual(allowedOutcomes(undefined, undefined), ['A', 'B', 'neither']);
});

test('Two answers scores like a normal question', () => {
  for (const outcome of ['A', 'B', 'neither'] as Outcome[]) {
    assert.deepEqual(scoreDelta(600, 'A', outcome, 'two-answers', 'A'), scoreDelta(600, 'A', outcome));
  }
});

test('A team cannot use a power it did not draft', () => {
  const game = boardWithPowers(['risk', 'steal', 'two-answers'], undefined);
  assert.equal(available(game, 'gift', 'A'), false);
  assert.throws(() => togglePower(game, 'gift', 'A'));
  assert.equal(available(game, 'two-answers', 'A'), true);
  assert.equal(available(game, 'lockout', 'A'), false);
});

test('Teams without a draft keep the original three powers', () => {
  const game = boardWithPowers(undefined, undefined);
  assert.deepEqual(teamPowers(game.teams.A), ['risk', 'gift', 'steal']);
  assert.equal(available(game, 'risk', 'A'), true);
  assert.equal(available(game, 'lockout', 'A'), false);
});

test('Steal needs the stealing team to have drafted it', () => {
  const withoutSteal = boardWithPowers(undefined, ['risk', 'gift', 'lockout']);
  const selected: Session = { ...withoutSteal, phase: 'prequestion', activeId: withoutSteal.tiles[0].question.id };
  assert.equal(available(selected, 'steal', 'B'), false);
  const withSteal: Session = { ...selected, teams: { ...selected.teams, B: { ...selected.teams.B, powers: ['steal', 'gift', 'lockout'] } } };
  assert.equal(available(withSteal, 'steal', 'B'), true);
});

// ---- Bug A2: opening a correction while a power is selected on the board -----------

test('A correction cannot start while a power is selected, so a selected Gift never costs 200', () => {
  // A scored question on team A's tile leaves team B on turn with its Gift still unused.
  const scored = confirmScoring({ ...scoringSession('A', 600), activePower: undefined, activePowerTeam: undefined }, 'A');
  const withGift: Session = { ...scored, teams: { ...scored.teams, B: { ...scored.teams.B, used: [] } },
    tiles: [...scored.tiles, { question: { ...scored.tiles[0].question, id: 'normal/general/mixed/3' }, owner: 'B', completed: false }] };
  const giftSelected = togglePower(withGift, 'gift', 'B');
  assert.equal(giftSelected.teams.A.score, withGift.teams.A.score + 200);
  assert.throws(() => beginCorrection(giftSelected), /ألغِ القوة/);
  // With the power cancelled first, the correction runs and the scores are untouched.
  const cancelled = togglePower(giftSelected, 'gift', 'B');
  assert.deepEqual(cancelled.teams.A.score, withGift.teams.A.score);
  assert.equal(beginCorrection(cancelled).phase, 'correction');
});
