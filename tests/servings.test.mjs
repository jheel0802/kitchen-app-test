// requirements.md §1 and Bug 4: servings is optional, but when given it must be a number above 0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage } from './helpers.mjs';

test('✗ bug 4: servings "lots", "0" or "-3" is refused with "servings must be a number above 0"', async () => {
  const storage = new MemoryStorage();
  const app = await openApp(storage);
  for (const servings of ['lots', '0', '-3', '4 people']) {
    const result = app.recipes.add({ title: `Stew ${servings}`, servings });
    assert.equal(result.ok, false, `"${servings}" is refused`);
    assert.match(result.error, /servings must be a number above 0/i);
  }
  assert.deepEqual((await openApp(storage)).recipes.list(), []);
});

test('✓ bug 4: servings may be empty, a whole number or a decimal', async () => {
  const app = await openApp(new MemoryStorage());
  for (const servings of ['', '4', '1.5', '2,5', ' 6 ']) {
    assert.equal(app.recipes.add({ title: `Soup ${servings}`, servings }).ok, true, `"${servings}" is accepted`);
  }
});

test('✗ bug 4: editing a recipe to servings "lots" is refused and the recipe is unchanged', async () => {
  const storage = new MemoryStorage();
  const app = await openApp(storage);
  const soup = app.recipes.add({ title: 'Soup', servings: '4' }).item;
  const result = app.recipes.update(soup.id, { servings: 'lots' });
  assert.equal(result.ok, false);
  assert.match(result.error, /servings must be a number above 0/i);
  assert.equal((await openApp(storage)).recipes.get(soup.id).servings, '4');
});
