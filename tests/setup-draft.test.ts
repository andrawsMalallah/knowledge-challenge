import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyCategoryPicks, emptyPicks, isDraftComplete, nextBlockPicker, nextPowerPicker, pickPower, randomPowerPicks, removePick,
  canOpenSetupPage, isEarlierSetupPage, SETUP_PAGES, splitIntoBlocks, toggleCategoryPick, type PowerPicks
} from '../src/engine/setupDraft.ts';
import { ALL_POWERS } from '../src/engine/lifelines.ts';

/** Deterministic stand-in for Math.random so random drafts can be compared. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

test('the starter picks its whole block before the other team starts', () => {
  let picks = emptyPicks();
  const order: (string | undefined)[] = [];
  for (const power of ['risk', 'gift', 'steal', 'lockout', 'two-answers', 'risk'] as const) {
    order.push(nextPowerPicker(picks, 'B'));
    picks = pickPower(picks, 'B', power);
  }
  assert.deepEqual(order, ['B', 'B', 'B', 'A', 'A', 'A']);
  assert.equal(nextPowerPicker(picks, 'B'), undefined);
  assert.equal(isDraftComplete(picks), true);
  assert.deepEqual(picks.B, ['risk', 'gift', 'steal']);
  assert.deepEqual(picks.A, ['lockout', 'two-answers', 'risk']);
});

test('removing a pick hands the turn back to the team that removed it', () => {
  const starterDone: PowerPicks = { A: ['risk'], B: ['gift', 'steal', 'lockout'] };
  assert.equal(nextPowerPicker(starterDone, 'B'), 'A');
  assert.equal(nextPowerPicker(removePick(starterDone, 'B', 'steal'), 'B'), 'B', 'the starter refills its block first');
  const bothDone: PowerPicks = { A: ['risk', 'gift', 'steal'], B: ['gift', 'steal', 'lockout'] };
  assert.equal(nextPowerPicker(removePick(bothDone, 'A', 'gift'), 'B'), 'A');
});

test('the block rule also drives categories: half each, starter first', () => {
  assert.equal(nextBlockPicker({ A: 0, B: 0 }, 'A', 3), 'A');
  assert.equal(nextBlockPicker({ A: 2, B: 0 }, 'A', 3), 'A');
  assert.equal(nextBlockPicker({ A: 3, B: 0 }, 'A', 3), 'B');
  assert.equal(nextBlockPicker({ A: 3, B: 2 }, 'A', 3), 'B');
  assert.equal(nextBlockPicker({ A: 2, B: 3 }, 'A', 3), 'A');
  assert.equal(nextBlockPicker({ A: 3, B: 3 }, 'A', 3), undefined);
  assert.equal(nextBlockPicker({ A: 0, B: 0 }, 'B', 4), 'B');
});

test('a team cannot take the same power twice, but the other team can', () => {
  const starterDone: PowerPicks = { A: ['lockout', 'risk', 'gift'], B: [] };
  assert.deepEqual(pickPower(starterDone, 'A', 'lockout'), { A: ['lockout', 'risk', 'gift'], B: ['lockout'] }, 'B is on turn and may take it too');
  const sameTeamTwice: PowerPicks = { A: ['lockout'], B: [] };
  assert.deepEqual(pickPower(sameTeamTwice, 'A', 'lockout'), sameTeamTwice);
});

test('picking does nothing once both teams have their three', () => {
  const full: PowerPicks = { A: ['risk', 'gift', 'steal'], B: ['risk', 'gift', 'steal'] };
  assert.deepEqual(pickPower(full, 'A', 'lockout'), full);
});

test('random draft gives each team three different valid powers, repeatably', () => {
  const first = randomPowerPicks(seededRandom(7));
  const again = randomPowerPicks(seededRandom(7));
  assert.deepEqual(first, again);
  for (const team of ['A', 'B'] as const) {
    assert.equal(first[team].length, 3);
    assert.equal(new Set(first[team]).size, 3);
    assert.ok(first[team].every(power => ALL_POWERS.includes(power)));
  }
  assert.equal(isDraftComplete(first), true);
});

test('a category goes to the team on turn and comes back off whichever team picked it', () => {
  let picks = emptyCategoryPicks();
  for (const id of ['c1', 'c2', 'c3', 'c4']) picks = toggleCategoryPick(picks, 'B', 2, id);
  assert.deepEqual(picks, { B: ['c1', 'c2'], A: ['c3', 'c4'] });
  assert.deepEqual(toggleCategoryPick(picks, 'B', 2, 'c5'), picks, 'both blocks are full');
  const removed = toggleCategoryPick(picks, 'B', 2, 'c1');
  assert.deepEqual(removed, { B: ['c2'], A: ['c3', 'c4'] });
  assert.deepEqual(toggleCategoryPick(removed, 'B', 2, 'c9'), { B: ['c2', 'c9'], A: ['c3', 'c4'] }, 'B refills its own block');
});

test('a flat list splits into the starter block first, then the other team', () => {
  assert.deepEqual(splitIntoBlocks(['c1', 'c2', 'c3', 'c4', 'c5', 'c6'], 'A', 3), { A: ['c1', 'c2', 'c3'], B: ['c4', 'c5', 'c6'] });
  assert.deepEqual(splitIntoBlocks(['c1', 'c2', 'c3', 'c4', 'c5'], 'B', 2), { B: ['c1', 'c2'], A: ['c3', 'c4'] }, 'extras beyond both blocks are dropped');
  assert.deepEqual(splitIntoBlocks(['c1'], 'B', 3), { B: ['c1'], A: [] });
});

test('setup pages open in order, and powers only once every category is chosen', () => {
  assert.deepEqual(SETUP_PAGES, ['settings', 'categories', 'powers']);
  assert.equal(canOpenSetupPage('settings', false), true);
  assert.equal(canOpenSetupPage('categories', false), true);
  assert.equal(canOpenSetupPage('powers', false), false);
  assert.equal(canOpenSetupPage('powers', true), true);
});

test('the step bar only jumps back to earlier pages, never forward', () => {
  assert.equal(isEarlierSetupPage('settings', 'powers'), true);
  assert.equal(isEarlierSetupPage('categories', 'powers'), true);
  assert.equal(isEarlierSetupPage('powers', 'powers'), false);
  assert.equal(isEarlierSetupPage('powers', 'settings'), false);
  assert.equal(isEarlierSetupPage('categories', 'settings'), false);
});
