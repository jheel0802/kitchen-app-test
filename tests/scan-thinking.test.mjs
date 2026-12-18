// requirements.md §10 Scan the pantry from a photo: asking Gemini to think less.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage } from './helpers.mjs';

const PHOTO = { mimeType: 'image/jpeg', data: 'U0hFTEZQSE9UT0JZVEVT' };
const ok = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{
  text: JSON.stringify({ items: [{ name: 'Honey', amount: 680, unit: 'g' }] }),
}] } }] }), { status: 200 });
const refuse = (message) => new Response(JSON.stringify({ error: { message } }), { status: 400 });

// A fake Gemini answering each request in turn with the given responses.
function fakeGemini(...responses) {
  const fn = async (url, init) => {
    fn.bodies.push(JSON.parse(init.body));
    return responses[fn.bodies.length - 1]();
  };
  fn.bodies = [];
  return fn;
}

async function scanWith(fetch) {
  const { createScanner } = await import('../src/scan.js');
  const { createSettings } = await import('../src/assistant.js');
  const storage = new MemoryStorage();
  const store = await openApp(storage);
  const settings = createSettings(storage);
  settings.setKey('test-key');
  return createScanner({ store, settings, fetch }).scan(PHOTO);
}

test('✓ scan: asks Gemini to think less so the answer comes sooner', async () => {
  const fetch = fakeGemini(ok);
  const result = await scanWith(fetch);
  assert.equal(result.error, undefined);
  assert.equal(fetch.bodies.length, 1);
  assert.deepEqual(fetch.bodies[0].generationConfig.thinkingConfig, { thinkingLevel: 'low' });
});

test('✗ scan: a model that refuses the thinking setting is asked once more without it, and the scan still works', async () => {
  const fetch = fakeGemini(() => refuse('thinking_level is not supported by this model.'), ok);
  const result = await scanWith(fetch);
  assert.equal(result.error, undefined);
  assert.deepEqual(result.rows.map((r) => [r.name, r.quantity]), [['Honey', '680 g']]);
  assert.equal(fetch.bodies.length, 2);
  assert.equal(fetch.bodies[1].generationConfig.thinkingConfig, undefined);
  assert.deepEqual(fetch.bodies[1].contents, fetch.bodies[0].contents, 'the same photo is sent again');
});

test('✗ scan: any other refusal is not retried and shows Gemini\'s reason', async () => {
  const fetch = fakeGemini(() => refuse('Unable to process input image.'));
  const result = await scanWith(fetch);
  assert.equal(fetch.bodies.length, 1);
  assert.match(result.error, /Unable to process input image/);
});
