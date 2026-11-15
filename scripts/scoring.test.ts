import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { opposite, scoreDelta } from '../src/engine/rules.ts';
import type { Difficulty, Outcome, Session, TeamId, Tier } from '../src/types/game.ts';

// Vite resolves extensionless TypeScript imports; Node's test runner needs the suffix.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.includes('/src/engine/') && specifier.startsWith('.') && !/\.[^/]+$/.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  }
});
const { confirmScoring, beginCorrection, setCorrectionOutcome, confirmCorrection } = await import('../src/engine/correction.ts');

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
