// requirements.md §6 Works offline
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage, loadServiceWorker } from './helpers.mjs';

test('✓ offline: after one online visit the app opens offline, a recipe added offline is there after reopening offline', async () => {
  const sw = await loadServiceWorker();
  await sw.install();
  await sw.activate();

  sw.net.online = false;
  for (const path of ['./', './index.html']) {
    const res = await sw.fetch(path);
    assert.equal(res.ok, true, `${path} should load from the cache while offline`);
  }

  const storage = new MemoryStorage();
  let app = await openApp(storage);
  assert.equal(app.recipes.add({ title: 'Offline Soup' }).ok, true);
  app = await openApp(storage);
  assert.deepEqual(app.recipes.list().map((r) => r.title), ['Offline Soup']);
  assert.equal((await sw.fetch('./index.html')).ok, true);
});

test('✗ offline: opening offline after a new version is published keeps the current version and data, and the update installs on the next online visit', async () => {
  const sw = await loadServiceWorker();
  const old = await sw.caches.open('kitchen-old-version');
  await old.put('./', new Response('old app'));
  await old.put('./index.html', new Response('old app'));

  const storage = new MemoryStorage();
  (await openApp(storage)).recipes.add({ title: 'Pancakes' });

  sw.net.online = false;
  await sw.install().catch(() => {});
  const res = await sw.fetch('./index.html');
  assert.equal(await res.text(), 'old app', 'current version should keep working offline');
  assert.ok(await sw.caches.has('kitchen-old-version'), 'old version must not be removed while offline');
  assert.deepEqual((await openApp(storage)).recipes.list().map((r) => r.title), ['Pancakes']);

  sw.net.online = true;
  await sw.install();
  await sw.activate();
  assert.equal(await sw.caches.has('kitchen-old-version'), false, 'old version is replaced once online');
  sw.net.online = false;
  assert.match(await (await sw.fetch('./index.html')).text(), /network copy/);
  assert.deepEqual((await openApp(storage)).recipes.list().map((r) => r.title), ['Pancakes']);
});
