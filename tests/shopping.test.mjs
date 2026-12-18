// requirements.md §3 Shopping list
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage, confirmer } from './helpers.mjs';

test('✓ shopping: add "Milk, 1 L", edit it to "Milk, 2 L", delete it after confirming; each change holds after reopening', async () => {
  const storage = new MemoryStorage();
  let app = await openApp(storage);
  const item = app.shopping.add({ name: 'Milk', quantity: '1 L' }).item;
  assert.deepEqual(app.shopping.list().map(({ name, quantity }) => ({ name, quantity })), [{ name: 'Milk', quantity: '1 L' }]);
  app = await openApp(storage);
  assert.equal(app.shopping.list().length, 1);

  assert.equal(app.shopping.update(item.id, { quantity: '2 L' }).ok, true);
  app = await openApp(storage);
  assert.equal(app.shopping.list()[0].quantity, '2 L');

  const confirm = confirmer(true);
  assert.equal(app.shopping.remove(item.id, confirm).ok, true);
  assert.deepEqual(confirm.messages, ['Delete Milk?']);
  app = await openApp(storage);
  assert.deepEqual(app.shopping.list(), []);
});

test('✗ shopping: an empty name or a name of only spaces is refused with "name is needed"', async () => {
  const app = await openApp(new MemoryStorage());
  for (const name of ['', '   ']) {
    const result = app.shopping.add({ name, quantity: '1' });
    assert.equal(result.ok, false);
    assert.match(result.error, /name is needed/i);
  }
  assert.deepEqual(app.shopping.list(), []);
});

test('✗ shopping: adding "milk" while "Milk" exists adds no duplicate and offers to update the existing "Milk"', async () => {
  const app = await openApp(new MemoryStorage());
  const existing = app.shopping.add({ name: 'Milk', quantity: '1 L' }).item;

  const result = app.shopping.add({ name: 'milk', quantity: '2 L' });
  assert.equal(result.ok, false);
  assert.equal(result.existing.id, existing.id, 'should point at the existing item to update its quantity');
  assert.deepEqual(app.shopping.list().map(({ name, quantity }) => ({ name, quantity })), [{ name: 'Milk', quantity: '1 L' }]);
});

test('✗ shopping: renaming another item to "Milk" while "Milk" exists is refused with "already exists"', async () => {
  const app = await openApp(new MemoryStorage());
  app.shopping.add({ name: 'Milk' });
  const other = app.shopping.add({ name: 'Sugar' }).item;

  const result = app.shopping.update(other.id, { name: 'Milk' });
  assert.equal(result.ok, false);
  assert.match(result.error, /item with that name already exists/i);
  assert.deepEqual(app.shopping.list().map((i) => i.name).sort(), ['Milk', 'Sugar']);
});
