// requirements.md §1 Recipes
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage, confirmer } from './helpers.mjs';

test('✓ recipes: add "Pancakes" with only a title, edit it to add steps, delete it after confirming; each change holds after reopening', async () => {
  const storage = new MemoryStorage();
  let app = await openApp(storage);
  const added = app.recipes.add({ title: 'Pancakes' });
  assert.equal(added.ok, true);

  app = await openApp(storage);
  assert.deepEqual(app.recipes.list().map((r) => r.title), ['Pancakes']);

  assert.equal(app.recipes.update(added.item.id, { steps: 'Mix. Fry.' }).ok, true);
  app = await openApp(storage);
  assert.equal(app.recipes.list()[0].steps, 'Mix. Fry.');

  const confirm = confirmer(true);
  assert.equal(app.recipes.remove(added.item.id, confirm).ok, true);
  assert.deepEqual(confirm.messages, ['Delete Pancakes?']);
  app = await openApp(storage);
  assert.deepEqual(app.recipes.list(), []);
});

test('✗ recipes: an empty title or a title of only spaces is refused with "title is needed"', async () => {
  const app = await openApp(new MemoryStorage());
  for (const title of ['', '   ']) {
    const result = app.recipes.add({ title });
    assert.equal(result.ok, false);
    assert.match(result.error, /title is needed/i);
  }
  assert.deepEqual(app.recipes.list(), []);
});

test('✗ recipes: adding "pancakes" or renaming another recipe to "Pancakes" is refused with "already exists"', async () => {
  const app = await openApp(new MemoryStorage());
  app.recipes.add({ title: 'Pancakes' });
  const waffles = app.recipes.add({ title: 'Waffles' }).item;

  const dupAdd = app.recipes.add({ title: 'pancakes' });
  assert.equal(dupAdd.ok, false);
  assert.match(dupAdd.error, /recipe with that title already exists/i);

  const dupRename = app.recipes.update(waffles.id, { title: 'Pancakes' });
  assert.equal(dupRename.ok, false);
  assert.match(dupRename.error, /recipe with that title already exists/i);

  assert.deepEqual(app.recipes.list().map((r) => r.title).sort(), ['Pancakes', 'Waffles']);
});

test('✗ recipes: cancelling the delete prompt keeps the recipe', async () => {
  const storage = new MemoryStorage();
  let app = await openApp(storage);
  const { item } = app.recipes.add({ title: 'Pancakes' });

  const confirm = confirmer(false);
  app.recipes.remove(item.id, confirm);
  assert.deepEqual(confirm.messages, ['Delete Pancakes?']);

  app = await openApp(storage);
  assert.deepEqual(app.recipes.list().map((r) => r.title), ['Pancakes']);
});
