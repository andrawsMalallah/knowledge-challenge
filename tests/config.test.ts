import test from 'node:test';
import assert from 'node:assert/strict';
import { PRIMARY_MS, STEAL_MS } from '../src/engine/timer.ts';
import {
  DEFAULT_TEAM_COLORS, DEFAULT_TEAM_NAMES, GIFT_OWNER_REWARD, GIFT_PROVISIONAL_POINTS,
  LIGHT_TEAM_COLOR, STEAL_RECOVERY_BONUS, TEAM_PALETTE
} from '../src/config/gameConfig.ts';

// These values are game rules; a change here must be a deliberate rule change.
test('timer durations stay 60 and 15 seconds', () => {
  assert.equal(PRIMARY_MS, 60_000);
  assert.equal(STEAL_MS, 15_000);
});

test('power point values stay unchanged', () => {
  assert.equal(GIFT_PROVISIONAL_POINTS, 200);
  assert.equal(GIFT_OWNER_REWARD, 1200);
  assert.equal(STEAL_RECOVERY_BONUS, 200);
});

test('team defaults stay unchanged', () => {
  assert.deepEqual([...TEAM_PALETTE], ['#2563EB', '#DC2626', '#16A34A', '#FACC15', '#9333EA']);
  assert.equal(LIGHT_TEAM_COLOR, '#FACC15');
  assert.deepEqual(DEFAULT_TEAM_NAMES, { A: 'فريق التحدي', B: 'فريق المعرفة' });
  assert.deepEqual(DEFAULT_TEAM_COLORS, { A: '#2563EB', B: '#DC2626' });
});
