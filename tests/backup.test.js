// Tests for must-have 5 in requirements.md: export and import.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportData, importData } from '../src/backup.js';

const data = {
  version: 1,
  recipes: [{
    id: 'r1', title: 'Pesto pasta', servings: 2,
    ingredients: [{ name: 'pasta', amount: 200, unit: 'g' }], steps: 'Boil.',
  }],
  pantry: [{ id: 'p1', name: 'pasta', amount: 500, unit: 'g' }],
};

test('export then import gives back the same recipes and pantry', () => {
  const result = importData(exportData(data));
  assert.equal(result.ok, true);
  assert.deepEqual(result.data.recipes, data.recipes);
  assert.deepEqual(result.data.pantry, data.pantry);
});

test('a damaged file is refused', () => {
  const text = exportData(data).slice(0, 40);
  const result = importData(text);
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
  assert.equal(result.data, undefined);
});

test('a file from another app is refused', () => {
  for (const text of ['{"notes": []}', '[1, 2, 3]', '"hello"', '{"recipes": [{"title": 5}], "pantry": []}']) {
    assert.equal(importData(text).ok, false, `${text} should be refused`);
  }
});

test('a refused file gets a plain message with no technical details', () => {
  for (const text of ['{oops', '{"notes": []}']) {
    const { error } = importData(text);
    assert.equal(error, "This file isn't a kitchen backup, or it's damaged. Nothing was changed.");
  }
});

test('a backup holds only recipes and pantry, nothing else', () => {
  const parsed = JSON.parse(exportData({ ...data, somethingElse: 'secret' }));
  assert.deepEqual(Object.keys(parsed).sort(), ['app', 'exportedAt', 'pantry', 'recipes', 'version']);
});
