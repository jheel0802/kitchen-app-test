// requirements.md §10 Scan the pantry from a photo: the time limit.
// A fake clock stands in for real waiting, so these run instantly.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage } from './helpers.mjs';

const PHOTO = { mimeType: 'image/jpeg', data: 'U0hFTEZQSE9UT0JZVEVT' };
const pantryView = (store) => store.pantry.list().map(({ name, quantity }) => ({ name, quantity }));

// A Gemini that answers only when told to, and stops when the app gives up.
function slowGemini() {
  const fn = (url, init) => new Promise((resolve, reject) => {
    fn.answer = () => resolve(new Response(JSON.stringify({ candidates: [{ content: { parts: [{
      text: JSON.stringify({ items: [{ name: 'Ghee', amount: 765, unit: 'g' }] }),
    }] } }] }), { status: 200 }));
    init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  });
  return fn;
}

async function openScanner(storage, fetch) {
  const { createScanner } = await import('../src/scan.js');
  const { createSettings } = await import('../src/assistant.js');
  const store = await openApp(storage);
  const settings = createSettings(storage);
  settings.setKey('test-key');
  return { store, scanner: createScanner({ store, settings, fetch }) };
}

const settled = (promise) => {
  const state = { done: false };
  promise.then((v) => { state.done = true; state.value = v; });
  return state;
};
const flush = () => new Promise((r) => setImmediate(r));

test('✓ scan: a photo that takes Gemini more than 45 seconds still works; scans wait up to 90 seconds, longer than the Assistant', async (t) => {
  const { SCAN_TIMEOUT_MS } = await import('../src/scan.js');
  const { TIMEOUT_MS } = await import('../src/assistant.js');
  assert.equal(SCAN_TIMEOUT_MS, 90000);
  assert.equal(TIMEOUT_MS, 45000, 'the Assistant keeps its own limit');

  t.mock.timers.enable({ apis: ['setTimeout'] });
  const fetch = slowGemini();
  const { scanner } = await openScanner(new MemoryStorage(), fetch);
  const result = settled(scanner.scan(PHOTO));
  await flush();

  t.mock.timers.tick(60000);
  await flush();
  assert.equal(result.done, false, 'still waiting after 60 seconds');

  fetch.answer();
  for (let i = 0; i < 5 && !result.done; i++) await flush();
  assert.equal(result.value.error, undefined);
  assert.deepEqual(result.value.rows.map((r) => [r.name, r.quantity]), [['Ghee', '765 g']]);
});

test('✗ scan: after 90 seconds with no answer it stops waiting, says Gemini took too long, and changes nothing', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const storage = new MemoryStorage();
  const { store, scanner } = await openScanner(storage, slowGemini());
  store.pantry.add({ name: 'Ghee', quantity: '765 g' });
  const result = settled(scanner.scan(PHOTO));
  await flush();

  t.mock.timers.tick(89000);
  await flush();
  assert.equal(result.done, false, 'still waiting just before 90 seconds');

  t.mock.timers.tick(1000);
  for (let i = 0; i < 5 && !result.done; i++) await flush();
  assert.equal(result.done, true);
  assert.match(result.value.error, /took too long/i);
  assert.match(result.value.error, /Nothing was changed/);
  assert.deepEqual(pantryView(await openApp(storage)), [{ name: 'Ghee', quantity: '765 g' }]);
});
