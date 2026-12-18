// Tests for must-have 6 in requirements.md: data is still there after a reload.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadData, saveData, STORAGE_KEY } from '../src/storage.js';

function fakeStorage() {
  const values = new Map();
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

test('saved data comes back after a reload', () => {
  const storage = fakeStorage();
  const data = { version: 1, recipes: [{ id: 'r1', title: 'Soup', servings: 2, ingredients: [], steps: '' }], pantry: [] };
  saveData(data, storage);
  assert.deepEqual(loadData(storage), data);
});

test('a first visit starts empty', () => {
  assert.deepEqual(loadData(fakeStorage()), { version: 1, recipes: [], pantry: [] });
});

test('broken saved data starts empty instead of crashing', () => {
  const storage = fakeStorage();
  storage.setItem(STORAGE_KEY, '{not json');
  assert.deepEqual(loadData(storage), { version: 1, recipes: [], pantry: [] });
});
