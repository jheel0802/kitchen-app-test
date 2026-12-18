// requirements.md §4 Search
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage } from './helpers.mjs';

const names = (r) => ({
  recipes: r.recipes.map((x) => x.title),
  pantry: r.pantry.map((x) => x.name),
  shopping: r.shopping.map((x) => x.name),
});

test('✓ search: "RICE" finds the recipe "Fried Rice" and the pantry item "Rice"', async () => {
  const app = await openApp(new MemoryStorage());
  app.recipes.add({ title: 'Fried Rice' });
  app.recipes.add({ title: 'Pancakes' });
  app.pantry.add({ name: 'Rice', quantity: '2 kg' });
  app.shopping.add({ name: 'Milk' });

  const result = app.search('RICE');
  assert.deepEqual(names(result), { recipes: ['Fried Rice'], pantry: ['Rice'], shopping: [] });
  assert.notEqual(result.message, 'No results found');
});

test('✗ search: a word only in a recipe\'s steps or notes finds nothing and shows "No results found"', async () => {
  const app = await openApp(new MemoryStorage());
  app.recipes.add({ title: 'Omelette', steps: 'Whisk with saffron.', notes: 'Saffron is optional.' });

  const result = app.search('saffron');
  assert.deepEqual(names(result), { recipes: [], pantry: [], shopping: [] });
  assert.equal(result.message, 'No results found');
});

test('✗ search: an empty search box shows "No results found"', async () => {
  const app = await openApp(new MemoryStorage());
  app.recipes.add({ title: 'Fried Rice' });
  app.pantry.add({ name: 'Rice' });

  const result = app.search('');
  assert.deepEqual(names(result), { recipes: [], pantry: [], shopping: [] });
  assert.equal(result.message, 'No results found');
});
