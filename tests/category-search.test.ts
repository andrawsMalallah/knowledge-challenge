import test from 'node:test';
import assert from 'node:assert/strict';
import { searchCatalog, searchTerm } from '../src/services/categoryCatalog.ts';
import type { CategoryCatalog } from '../src/types/catalog.ts';

const catalog: CategoryCatalog = {
  roots: ['general'],
  nodes: [
    { id: 'general', name: 'عام', parentId: null, kind: 'group', isPlayable: false, questionFile: null },
    { id: 'general/ranks', name: 'رتب', parentId: 'general', kind: 'topic', isPlayable: true, questionFile: null }
  ]
};

test('a search starts at three letters; shorter ones find nothing', () => {
  for (const query of ['', 'ر', 'رت', '  رت  ', 'رَتْ']) {
    assert.equal(searchTerm(query), '', query);
    assert.deepEqual(searchCatalog(catalog, query), [], query);
  }
  assert.deepEqual(searchCatalog(catalog, 'رتب').map(result => result.node.id), ['general/ranks']);
  // The category's own name counts too, and brings its subcategories with it.
  assert.deepEqual(searchCatalog(catalog, 'عام').map(result => result.node.id), ['general/ranks']);
});
