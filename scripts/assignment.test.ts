import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import type { Category } from '../src/types/game.ts';

// Resolve the engine's Vite-style imports when running directly with Node.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.includes('/src/engine/') && specifier.startsWith('.') && !/\.[^/]+$/.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  }
});
const { selectRandomCategoryIds } = await import('../src/engine/assignment.ts');
const categories: Category[] = Array.from({length:12}, (_, index) => ({
  id:`general/topic-${index}`,name:`تصنيف ${index}`,isPlayable:true
}));

for (const count of [4,6,8] as const) {
  test(`random setup selects exactly ${count} distinct subcategories without mutating the catalog`, () => {
    const original = structuredClone(categories);
    const selected = selectRandomCategoryIds(categories,count,()=>0.5);
    assert.equal(selected.length,count);
    assert.equal(new Set(selected).size,count);
    assert.ok(selected.every(id=>categories.some(category=>category.id===id)));
    assert.deepEqual(categories,original);
  });
}

test('a fresh random choice replaces a full previous selection instead of filling it', () => {
  const first = selectRandomCategoryIds(categories,6,()=>0);
  const second = selectRandomCategoryIds(categories,6,()=>0.999);
  assert.equal(second.length,6);
  assert.notDeepEqual(first,second);
  assert.ok(second.some(id=>!first.includes(id)));
});

test('unselectable entries and duplicate IDs cannot occupy random slots', () => {
  const selected = selectRandomCategoryIds([
    ...categories.slice(0,4), categories[0], {id:'general',name:'مجموعة',isPlayable:false}
  ],4,()=>0.5);
  assert.deepEqual(new Set(selected),new Set(categories.slice(0,4).map(category=>category.id)));
});

test('empty or insufficient catalogs fail instead of returning a partial selection', () => {
  assert.throws(()=>selectRandomCategoryIds([],4),/كافية/);
  assert.throws(()=>selectRandomCategoryIds(categories.slice(0,5),6),/كافية/);
});

test('every selectable subcategory can enter a random selection', () => {
  for (const category of categories) {
    const rotations = categories.map((_, index)=>[
      ...categories.slice(index),...categories.slice(0,index)
    ]);
    assert.ok(rotations.some(catalog=>selectRandomCategoryIds(catalog,4,()=>0.999).includes(category.id)));
  }
});
