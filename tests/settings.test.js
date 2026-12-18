// Tests for must-have 7 in requirements.md: the Gemini key stays in this browser only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getKey, setKey, clearKey, describeKey, KEY_NAME } from '../src/settings.js';
import { exportData } from '../src/backup.js';
import { saveData, STORAGE_KEY } from '../src/storage.js';

function fakeStorage() {
  const values = new Map();
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

const SAMPLE_KEY = 'sample-key-for-tests-1234';

test('a saved key comes back, and removing it clears it', () => {
  const storage = fakeStorage();
  assert.equal(setKey(`  ${SAMPLE_KEY}  `, storage).ok, true);
  assert.equal(getKey(storage), SAMPLE_KEY);
  clearKey(storage);
  assert.equal(getKey(storage), '');
});

test('an empty key is refused', () => {
  assert.deepEqual(setKey('   ', fakeStorage()), { ok: false, error: 'Paste a key first.' });
});

test('the screen shows only the last 4 characters of the key', () => {
  assert.equal(describeKey(SAMPLE_KEY), 'Key saved (ends in 1234).');
  assert.equal(describeKey(''), 'No key saved.');
});

test('the key is kept apart from the data and is never in a backup', () => {
  const storage = fakeStorage();
  setKey(SAMPLE_KEY, storage);
  const data = { version: 1, recipes: [], pantry: [] };
  saveData(data, storage);
  assert.notEqual(KEY_NAME, STORAGE_KEY);
  assert.equal(storage.getItem(STORAGE_KEY).includes(SAMPLE_KEY), false);
  assert.equal(exportData(data).includes(SAMPLE_KEY), false);
});
