// requirements.md §5 Backup
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage, confirmer } from './helpers.mjs';

const snapshot = (app) => ({
  recipes: app.recipes.list(),
  pantry: app.pantry.list(),
  shopping: app.shopping.list(),
});

async function seeded(storage = new MemoryStorage()) {
  const app = await openApp(storage);
  app.recipes.add({ title: 'Pancakes', ingredients: 'Flour, eggs', steps: 'Mix. Fry.', servings: '4', notes: 'Sunday' });
  app.recipes.add({ title: 'Fried Rice' });
  app.pantry.add({ name: 'Rice', quantity: '2 kg' });
  app.shopping.add({ name: 'Milk', quantity: '1 L' });
  return app;
}

test('✓ backup: export, delete a recipe, import and confirm; data matches the backup exactly and the recipe is back', async () => {
  const storage = new MemoryStorage();
  let app = await seeded(storage);
  const before = snapshot(app);
  const file = app.exportData();

  const pancakes = app.recipes.list().find((r) => r.title === 'Pancakes');
  app.recipes.remove(pancakes.id, confirmer(true));

  const confirm = confirmer(true);
  assert.equal(app.importData(file, confirm).ok, true);
  assert.deepEqual(confirm.messages, ['This will replace all your data. Continue?']);
  assert.deepEqual(snapshot(app), before);

  app = await openApp(storage);
  assert.deepEqual(snapshot(app), before);
});

test('✗ backup: cancelling the import prompt changes nothing', async () => {
  const app = await seeded();
  const file = app.exportData();
  app.shopping.add({ name: 'Eggs' });
  const before = snapshot(app);

  const confirm = confirmer(false);
  app.importData(file, confirm);
  assert.deepEqual(confirm.messages, ['This will replace all your data. Continue?']);
  assert.deepEqual(snapshot(app), before);
});

test('✗ backup: importing a photo or a corrupted file shows an error and leaves the data unchanged', async () => {
  const app = await seeded();
  const before = snapshot(app);
  const good = app.exportData();
  const photo = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]).toString('latin1');
  const corrupted = good.slice(0, Math.floor(good.length / 2));

  for (const file of [photo, corrupted]) {
    const result = app.importData(file, confirmer(true));
    assert.equal(result.ok, false);
    assert.ok(result.error, 'should show an error');
    assert.deepEqual(snapshot(app), before);
  }
});
