import test from 'node:test';
import assert from 'node:assert/strict';
import type { Session, TieBreakerState } from '../src/types/game.ts';
import {
  allowsReboundPhase, canCorrectTieFromReady, canCorrectTieFromResult, categoryName, firstResponder, isPlayableMatch
} from '../src/engine/sessionQueries.ts';

function tie(overrides: Partial<TieBreakerState>): TieBreakerState {
  return { format: 'shootout', questions: [], confirmed: ['A'], first: 'A', status: 'ready', earlyDraw: false, ...overrides };
}

test('ready screen allows tie correction only with a confirmed, unopened, eligible attempt', () => {
  assert.equal(canCorrectTieFromReady(tie({})), true);
  assert.equal(canCorrectTieFromReady(tie({ pending: { index: 1 } })), false);
  assert.equal(canCorrectTieFromReady(tie({ correctionEligible: false })), false);
  assert.equal(canCorrectTieFromReady(tie({ confirmed: [] })), false);
  // The ready screen ignores earlyDraw; only the result screen checks it.
  assert.equal(canCorrectTieFromReady(tie({ earlyDraw: true })), true);
});

test('result screen allows tie correction only for a confirmed, eligible, non-early-draw tie', () => {
  assert.equal(canCorrectTieFromResult(undefined), false);
  assert.equal(canCorrectTieFromResult(tie({})), true);
  assert.equal(canCorrectTieFromResult(tie({ confirmed: [] })), false);
  assert.equal(canCorrectTieFromResult(tie({ correctionEligible: false })), false);
  assert.equal(canCorrectTieFromResult(tie({ earlyDraw: true })), false);
  // The result screen ignores a pending attempt; only the ready screen checks it.
  assert.equal(canCorrectTieFromResult(tie({ pending: { index: 1 } })), true);
});

const game = {
  categories: [{ id: 'general/mixed', name: 'معلومات متنوعة' }],
  activePower: undefined, activePowerTeam: undefined
} as unknown as Session;

test('categoryName finds the display name, or undefined for an unknown category', () => {
  assert.equal(categoryName(game, 'general/mixed'), 'معلومات متنوعة');
  assert.equal(categoryName(game, 'missing'), undefined);
});

test('firstResponder is the tile owner unless Steal is active', () => {
  assert.equal(firstResponder(game, 'A'), 'A');
  assert.equal(firstResponder({ ...game, activePower: 'risk', activePowerTeam: 'A' }, 'A'), 'A');
  assert.equal(firstResponder({ ...game, activePower: 'steal', activePowerTeam: 'B' }, 'A'), 'B');
  assert.equal(firstResponder({ ...game, activePower: 'steal', activePowerTeam: undefined }, 'A'), 'A');
});

test('the 15-second rebound runs except under Lock out and in shootout attempts', () => {
  const game = (overrides: Partial<Session>) => ({ activePower: undefined, tie: undefined, ...overrides }) as Session;
  assert.equal(allowsReboundPhase(game({}), 'question'), true);
  assert.equal(allowsReboundPhase(game({ activePower: 'steal', activePowerTeam: 'B' }), 'question'), true);
  assert.equal(allowsReboundPhase(game({ activePower: 'two-answers', activePowerTeam: 'A' }), 'question'), true);
  assert.equal(allowsReboundPhase(game({ activePower: 'lockout', activePowerTeam: 'A' }), 'question'), false);
  assert.equal(allowsReboundPhase(game({ tie: tie({}) }), 'tie-question'), false);
  assert.equal(allowsReboundPhase(game({ tie: tie({ format: undefined }) }), 'tie-question'), true);
});

test('a saved match can still be played unless it ended with a result, an early draw excepted', () => {
  assert.equal(isPlayableMatch({ phase: 'board' } as Session), true);
  assert.equal(isPlayableMatch({ phase: 'tie-ready' } as Session), true);
  assert.equal(isPlayableMatch({ phase: 'result', tie: tie({}) } as Session), false);
  assert.equal(isPlayableMatch({ phase: 'result', tie: tie({ earlyDraw: true }) } as Session), true);
  assert.equal(isPlayableMatch({ phase: 'result' } as Session), false);
});
