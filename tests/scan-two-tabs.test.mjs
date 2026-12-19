// requirements.md Bug 2: Scan must not overwrite a pantry change made in another tab.
// Gemini is faked; two stores on the same storage are two tabs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage } from './helpers.mjs';

const PHOTO = { mimeType: 'image/jpeg', data: 'U0hFTEZQSE9UT0JZVEVT' };
const SHELF = [{ name: 'Milk', amount: 1, unit: 'L' }, { name: 'rice', amount: 1, unit: 'kg' }];

const fakeGemini = async () => new Response(JSON.stringify({
  candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify({ items: SHELF }) }] } }],
}), { status: 200 });

const pantryView = (store) => store.pantry.list().map(({ name, quantity }) => ({ name, quantity }));

test('✗ bug 2: the pantry changed in another tab between the screen and Approve; nothing is saved and the user is told to scan again', async () => {
  const { createScanner, applyScan } = await import('../src/scan.js');
  const { createSettings } = await import('../src/assistant.js');
  const storage = new MemoryStorage();
  const store = await openApp(storage);
  const settings = createSettings(storage);
  settings.setKey('test-key');
  store.pantry.add({ name: 'Rice', quantity: '2 kg' });
  const { rows } = await createScanner({ store, settings, fetch: fakeGemini }).scan(PHOTO);
  assert.ok(rows, 'the scan shows rows');

  const otherTab = await openApp(storage);
  assert.equal(otherTab.pantry.update(otherTab.pantry.find('Rice').id, { quantity: '5 kg' }).ok, true);

  const result = applyScan(store, rows);
  assert.equal(result.ok, false);
  assert.match(result.error, /scan again/i);
  assert.deepEqual(pantryView(await openApp(storage)), [{ name: 'Rice', quantity: '5 kg' }]);
});
