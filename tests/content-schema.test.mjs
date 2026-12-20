import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePrompt } from '../src/services/contentSchema.mjs';

test('duplicate-prompt key drops tashkeel, superscript alef and tatweel only', () => {
  assert.equal(normalizePrompt('مَـا  اسمُ  الكوكبِ؟'), 'ما اسم الكوكب؟');
  assert.equal(normalizePrompt('رحمٰن'), 'رحمن');
});

test('duplicate-prompt key keeps Arabic-Indic digits and letters', () => {
  // Digits U+0660–U+0669 sit inside the wrong range if the character class is misread.
  assert.equal(normalizePrompt('عام ١٩٦٠؟'), 'عام ١٩٦٠؟');
});
