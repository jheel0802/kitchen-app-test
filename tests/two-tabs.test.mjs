// requirements.md Bugs 1 and 2: two tabs open at once. Two stores on the same
// storage are two tabs; a change in one must never wipe a change in the other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage, confirmer } from './helpers.mjs';

test('✗ bug 1: adding a recipe in each of two tabs keeps both', async () => {
  const storage = new MemoryStorage();
  const tabA = await openApp(storage);
  const tabB = await openApp(storage);
  assert.equal(tabA.recipes.add({ title: 'Made in tab A' }).ok, true);
  assert.equal(tabB.recipes.add({ title: 'Made in tab B' }).ok, true);
  const reopened = await openApp(storage);
  assert.deepEqual(reopened.recipes.list().map((r) => r.title), ['Made in tab A', 'Made in tab B']);
});

test('✗ bug 1: an edit or delete in one tab keeps the other tab\'s changes, and the rules see them', async () => {
  const storage = new MemoryStorage();
  const tabA = await openApp(storage);
  const rice = tabA.pantry.add({ name: 'Rice', quantity: '2 kg' }).item;
  const tabB = await openApp(storage);
  const salt = tabB.pantry.add({ name: 'Salt' }).item;

  // tab A has never seen Salt, but must not add a second one
  assert.equal(tabA.pantry.add({ name: 'salt' }).ok, false);
  assert.equal(tabA.pantry.update(rice.id, { quantity: '1 kg' }).ok, true);
  assert.equal(tabB.shopping.add({ name: 'Milk' }).ok, true);
  assert.equal(tabA.pantry.remove(salt.id, confirmer(true)).ok, true);

  const reopened = await openApp(storage);
  assert.deepEqual(reopened.pantry.list().map((i) => `${i.name} ${i.quantity ?? ''}`.trim()), ['Rice 1 kg']);
  assert.deepEqual(reopened.shopping.list().map((i) => i.name), ['Milk']);
});
