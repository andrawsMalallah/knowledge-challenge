import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { loadSetupPreferences, saveSetupPreferences, type SetupPreferences } from '../src/services/settings.ts';

/** Node has no localStorage; a Map-backed stand-in is enough for these load/save rules. */
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); }
  }
});

const BASE: SetupPreferences = {
  teamAName: 'الصقور', teamBName: 'النمور', teamAColor: '#2563EB', teamBColor: '#DC2626',
  timerEnabled: true, tieLimit: 3, categoryCount: 6, categoryIds: ['general/mixed'], freezeThreshold: 3
};

function storeRaw(value: unknown): void {
  store.set('arabic-trivia:setup:v1', JSON.stringify(value));
}

beforeEach(() => store.clear());

test('saved power picks come back after a reload', () => {
  saveSetupPreferences({ ...BASE, powerPicks: { A: ['lockout', 'risk'], B: ['two-answers'] } });
  assert.deepEqual(loadSetupPreferences()?.powerPicks, { A: ['lockout', 'risk'], B: ['two-answers'] });
});

test('preferences saved before the draft existed still load, without picks', () => {
  storeRaw(BASE);
  const loaded = loadSetupPreferences();
  assert.equal(loaded?.teamAName, 'الصقور');
  assert.equal(loaded?.powerPicks, undefined);
});

for (const [label, powerPicks] of [
  ['an unknown power', { A: ['teleport'], B: [] }],
  ['a duplicate', { A: ['risk', 'risk'], B: [] }],
  ['more than three', { A: ['risk', 'gift', 'steal', 'lockout'], B: [] }],
  ['a missing team', { A: ['risk'] }],
  ['a non-array', { A: 'risk', B: [] }]
] as const) {
  test(`power picks with ${label} are dropped but the other preferences survive`, () => {
    storeRaw({ ...BASE, powerPicks });
    const loaded = loadSetupPreferences();
    assert.equal(loaded?.teamBName, 'النمور');
    assert.deepEqual(loaded?.categoryIds, ['general/mixed']);
    assert.equal(loaded?.powerPicks, undefined);
  });
}

test('a two-category quick game is remembered after a reload', () => {
  saveSetupPreferences({ ...BASE, categoryCount: 2 });
  assert.equal(loadSetupPreferences()?.categoryCount, 2);
});

test('the freeze bonus threshold comes back after a reload, including "off"', () => {
  for (const freezeThreshold of [4, 'off'] as const) {
    saveSetupPreferences({ ...BASE, freezeThreshold });
    assert.equal(loadSetupPreferences()?.freezeThreshold, freezeThreshold);
  }
});

test('an unknown or missing freeze threshold loads the default 3, keeping the other preferences', () => {
  for (const freezeThreshold of [2, 7, '3', null, undefined]) {
    storeRaw({ ...BASE, freezeThreshold });
    const loaded = loadSetupPreferences();
    assert.equal(loaded?.freezeThreshold, 3);
    assert.equal(loaded?.teamAName, 'الصقور');
  }
});
