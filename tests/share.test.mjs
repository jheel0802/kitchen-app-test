// requirements.md §8 Share the shopping list (download or copy)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage } from './helpers.mjs';

const names = (app) => app.shopping.list().map(({ name, quantity }) => ({ name, quantity }));

test('✓ share: the shopping list as text is a heading, then one "- name, quantity" line per item in list order', async () => {
  const app = await openApp(new MemoryStorage());
  app.shopping.add({ name: 'Milk', quantity: '1 L' });
  app.shopping.add({ name: 'Salt' });
  const before = names(app);

  const result = app.shoppingText();
  assert.equal(result.ok, true);
  assert.equal(result.text, 'Shopping list\n- Milk, 1 L\n- Salt\n');
  assert.deepEqual(names(app), before, 'sharing does not change the list');
});

test('✓ share: the download file is named shopping-list-<date>.txt', async () => {
  const app = await openApp(new MemoryStorage());
  app.shopping.add({ name: 'Milk', quantity: '1 L' });
  const result = app.shoppingText(new Date('2026-12-18T10:00:00Z'));
  assert.equal(result.fileName, 'shopping-list-2026-12-18.txt');
});

test('✗ share: an empty shopping list gives no text and says the list is empty', async () => {
  const app = await openApp(new MemoryStorage());
  const result = app.shoppingText();
  assert.equal(result.ok, false);
  assert.equal(result.text, undefined);
  assert.match(result.error, /shopping list is empty/i);
});

test('✗ share: items removed by Bought or Delete are not in the text', async () => {
  const app = await openApp(new MemoryStorage());
  const milk = app.shopping.add({ name: 'Milk', quantity: '1 L' }).item;
  const salt = app.shopping.add({ name: 'Salt' }).item;
  app.shopping.add({ name: 'Eggs', quantity: '12' });
  app.moveToPantry(milk.id, () => true);
  app.shopping.remove(salt.id, () => true);
  assert.equal(app.shoppingText().text, 'Shopping list\n- Eggs, 12\n');
});
