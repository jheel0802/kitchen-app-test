// requirements.md §7 Move bought items to the pantry
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage, confirmer } from './helpers.mjs';

const names = (list) => list.map(({ name, quantity }) => ({ name, quantity }));

test('✓ move: Bought on "Milk, 1 L" moves it to the pantry; holds after reopening', async () => {
  const storage = new MemoryStorage();
  let app = await openApp(storage);
  const milk = app.shopping.add({ name: 'Milk', quantity: '1 L' }).item;

  const confirm = confirmer(true);
  assert.equal(app.moveToPantry(milk.id, confirm).ok, true);
  assert.deepEqual(confirm.messages, [], 'no prompt when nothing is overwritten');

  app = await openApp(storage);
  assert.deepEqual(app.shopping.list(), []);
  assert.deepEqual(names(app.pantry.list()), [{ name: 'Milk', quantity: '1 L' }]);
});

test('✓ move: Bought on "Salt" with no quantity while "Salt, 500 g" is in the pantry keeps the pantry quantity, no prompt', async () => {
  const app = await openApp(new MemoryStorage());
  app.pantry.add({ name: 'Salt', quantity: '500 g' });
  const salt = app.shopping.add({ name: 'Salt' }).item;

  const confirm = confirmer(true);
  assert.equal(app.moveToPantry(salt.id, confirm).ok, true);
  assert.deepEqual(confirm.messages, []);
  assert.deepEqual(app.shopping.list(), []);
  assert.deepEqual(names(app.pantry.list()), [{ name: 'Salt', quantity: '500 g' }]);
});

test('✗ move: Bought on "milk, 1 L" while "Milk, 2 L" is in the pantry asks, and on confirm updates the quantity', async () => {
  const storage = new MemoryStorage();
  let app = await openApp(storage);
  app.pantry.add({ name: 'Milk', quantity: '2 L' });
  const milk = app.shopping.add({ name: 'milk', quantity: '1 L' }).item;

  const confirm = confirmer(true);
  assert.equal(app.moveToPantry(milk.id, confirm).ok, true);
  assert.deepEqual(confirm.messages, ['Milk is already in the pantry (2 L). Change its quantity to 1 L?']);

  app = await openApp(storage);
  assert.deepEqual(app.shopping.list(), []);
  assert.deepEqual(names(app.pantry.list()), [{ name: 'Milk', quantity: '1 L' }]);
});

test('✗ move: cancelling the "already in the pantry" prompt changes nothing on either list', async () => {
  const app = await openApp(new MemoryStorage());
  app.pantry.add({ name: 'Milk', quantity: '2 L' });
  const milk = app.shopping.add({ name: 'milk', quantity: '1 L' }).item;

  const result = app.moveToPantry(milk.id, confirmer(false));
  assert.equal(result.ok, false);
  assert.deepEqual(names(app.shopping.list()), [{ name: 'milk', quantity: '1 L' }]);
  assert.deepEqual(names(app.pantry.list()), [{ name: 'Milk', quantity: '2 L' }]);
});
