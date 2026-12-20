import test from 'node:test';
import assert from 'node:assert/strict';
import { HOW_TO_PLAY_SECTIONS, type HowToPlaySection } from '../src/config/howToPlay.ts';
import {
  FREEZE_THRESHOLD_OPTIONS, GIFT_OWNER_REWARD, GIFT_PROVISIONAL_POINTS, POWERS_PER_TEAM, STEAL_RECOVERY_BONUS
} from '../src/config/gameConfig.ts';
import { ALL_POWERS, POWER_DESCRIPTIONS, POWER_LABELS } from '../src/engine/lifelines.ts';
import { tiers } from '../src/engine/rules.ts';
import { PRIMARY_MS, STEAL_MS } from '../src/engine/timer.ts';
import { formatNumber } from '../src/services/formatting.ts';

const section = (id: string): HowToPlaySection => {
  const found = HOW_TO_PLAY_SECTIONS.find(candidate => candidate.id === id);
  assert.ok(found, `missing section ${id}`);
  return found;
};
const textOf = (id: string): string => {
  const { paragraphs, items = [], powers = [] } = section(id);
  return [...paragraphs, ...items, ...powers.flatMap(power => [power.label, power.rule])].join(' ');
};

test('the how-to-play page has the ten planned sections, each with a title and text', () => {
  assert.deepEqual(HOW_TO_PLAY_SECTIONS.map(candidate => candidate.id),
    ['idea', 'setup', 'board', 'question', 'points', 'powers', 'freeze', 'correction', 'tiebreaker', 'end']);
  for (const candidate of HOW_TO_PLAY_SECTIONS) {
    assert.ok(candidate.title.trim(), candidate.id);
    assert.ok(candidate.paragraphs.length + (candidate.items?.length ?? 0) + (candidate.powers?.length ?? 0) > 0, candidate.id);
  }
  assert.equal(new Set(HOW_TO_PLAY_SECTIONS.map(candidate => candidate.id)).size, HOW_TO_PLAY_SECTIONS.length);
});

test('every power is listed with the same name and rule the game uses', () => {
  const powers = section('powers').powers ?? [];
  assert.deepEqual(powers.map(power => power.id), [...ALL_POWERS]);
  for (const power of powers) {
    assert.equal(power.label, POWER_LABELS[power.id]);
    assert.equal(power.rule, POWER_DESCRIPTIONS[power.id]);
  }
  assert.match(textOf('setup'), new RegExp(formatNumber(POWERS_PER_TEAM)));
});

test('the rule numbers come from the game constants', () => {
  for (const points of tiers) assert.match(textOf('board'), new RegExp(formatNumber(points)));
  assert.match(textOf('question'), new RegExp(formatNumber(PRIMARY_MS / 1000)));
  assert.match(textOf('question'), new RegExp(formatNumber(STEAL_MS / 1000)));
  const powers = textOf('powers');
  for (const value of [GIFT_PROVISIONAL_POINTS, GIFT_OWNER_REWARD, STEAL_RECOVERY_BONUS]) assert.match(powers, new RegExp(formatNumber(value)));
  for (const threshold of FREEZE_THRESHOLD_OPTIONS) assert.match(textOf('freeze'), new RegExp(formatNumber(threshold)));
});
