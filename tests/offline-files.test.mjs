// requirements.md §6 Works offline: the cached file list matches the real files.
// A missing file makes the whole install fail on the live site, and a file left
// out of the list is missing offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, readdir, readFile } from 'node:fs/promises';
import { loadServiceWorker } from './helpers.mjs';

const ROOT = new URL('../', import.meta.url);
const SCOPE = 'https://kitchen.example/';

async function cachedPaths() {
  const sw = await loadServiceWorker();
  await sw.install();
  const [name] = await sw.caches.keys();
  const cache = await sw.caches.open(name);
  return (await cache.keys()).map((r) => r.url.slice(SCOPE.length));
}

test('✓ offline: every file the service worker caches exists in the repo', async () => {
  for (const path of await cachedPaths()) {
    await assert.doesNotReject(access(new URL(path || 'index.html', ROOT)), `${path} is cached but missing`);
  }
});

test('✓ offline: every app script, the stylesheet, the manifest and the icons are cached', async () => {
  const cached = new Set(await cachedPaths());
  const scripts = (await readdir(new URL('src/', ROOT))).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`);
  const html = await readFile(new URL('index.html', ROOT), 'utf8');
  const linked = [...html.matchAll(/(?:href|src)="\.\/([^"]+)"/g)].map((m) => m[1]);
  for (const path of ['', 'index.html', ...scripts, ...linked]) {
    assert.ok(cached.has(path), `${path || './'} should be cached for offline use`);
  }
});
