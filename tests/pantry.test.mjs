// requirements.md §2 Pantry list
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage, confirmer } from './helpers.mjs';

test('✓ pantry: add "Rice, 2 kg", edit it to "Rice, 1 kg", add "Salt" with no quantity, delete "Salt" after confirming; each change holds after reopening', async () => {
  const storage = new MemoryStorage();
  let app = await openApp(storage);
  const item = app.pantry.add({ name: 'Rice', quantity: '2 kg' }).item;
  assert.deepEqual(app.pantry.list().map(({ name, quantity }) => ({ name, quantity })), [{ name: 'Rice', quantity: '2 kg' }]);

  assert.equal(app.pantry.update(item.id, { quantity: '1 kg' }).ok, true);
  app = await openApp(storage);
  assert.equal(app.pantry.list()[0].quantity, '1 kg');

  const other = app.pantry.add({ name: 'Salt' });
  assert.equal(other.ok, true);
  app = await openApp(storage);
  assert.deepEqual(app.pantry.list().map((i) => i.name).sort(), ['Rice', 'Salt']);

  const confirm = confirmer(true);
  assert.equal(app.pantry.remove(other.item.id, confirm).ok, true);
  assert.deepEqual(confirm.messages, ['Delete Salt?']);
  app = await openApp(storage);
  assert.deepEqual(app.pantry.list().map(({ name, quantity }) => ({ name, quantity })), [{ name: 'Rice', quantity: '1 kg' }]);
});

test('✗ pantry: an empty name or a name of only spaces is refused with "name is needed"', async () => {
  const app = await openApp(new MemoryStorage());
  for (const name of ['', '   ']) {
    const result = app.pantry.add({ name, quantity: '1' });
    assert.equal(result.ok, false);
    assert.match(result.error, /name is needed/i);
  }
  assert.deepEqual(app.pantry.list(), []);
});

test('✗ pantry: adding "rice" while "Rice" exists adds no duplicate and offers to update the existing "Rice"', async () => {
  const app = await openApp(new MemoryStorage());
  const existing = app.pantry.add({ name: 'Rice', quantity: '2 kg' }).item;

  const result = app.pantry.add({ name: 'rice', quantity: '1 kg' });
  assert.equal(result.ok, false);
  assert.equal(result.existing.id, existing.id, 'should point at the existing item to update its quantity');
  assert.deepEqual(app.pantry.list().map(({ name, quantity }) => ({ name, quantity })), [{ name: 'Rice', quantity: '2 kg' }]);
});

test('✗ pantry: renaming another item to "Rice" while "Rice" exists is refused with "already exists"', async () => {
  const app = await openApp(new MemoryStorage());
  app.pantry.add({ name: 'Rice' });
  const other = app.pantry.add({ name: 'Sugar' }).item;

  const result = app.pantry.update(other.id, { name: 'Rice' });
  assert.equal(result.ok, false);
  assert.match(result.error, /item with that name already exists/i);
  assert.deepEqual(app.pantry.list().map((i) => i.name).sort(), ['Rice', 'Sugar']);
});
