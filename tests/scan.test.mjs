// requirements.md §10 Scan the pantry from a photo
// Gemini is faked here: it returns a scripted list of items, so these tests check
// the app's side (shrinking, the key, the approval rules) with no real key or network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage } from './helpers.mjs';

// A stand-in for the shrunk photo. Real photos are made in the browser.
const PHOTO = { mimeType: 'image/jpeg', data: 'U0hFTEZQSE9UT0JZVEVT' };

async function openScanner(storage, fetch, { key = 'test-key' } = {}) {
  const { createScanner, applyScan } = await import('../src/scan.js');
  const { createSettings } = await import('../src/assistant.js');
  const store = await openApp(storage);
  const settings = createSettings(storage);
  if (key) settings.setKey(key);
  const scanner = createScanner({ store, settings, fetch });
  return { store, settings, scanner, approve: (rows) => applyScan(store, rows) };
}

// A fake Gemini that answers with the given items as JSON text.
function fakeGemini(answer) {
  const fn = async (url, init) => {
    fn.requests.push({ url, init, body: JSON.parse(init.body) });
    const text = typeof answer === 'string' ? answer : JSON.stringify({ items: answer });
    return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] }), { status: 200 });
  };
  fn.requests = [];
  return fn;
}

const SHELF = [
  { name: 'Milk', amount: 1, unit: 'L' },
  { name: 'Eggs', amount: 6, unit: '' },
  { name: 'rice', amount: 1, unit: 'kg' },
];

const pantryView = (store) => store.pantry.list().map(({ name, quantity }) => ({ name, quantity }));
const allStored = (storage) => [...Array(storage.length).keys()].map((i) => storage.getItem(storage.key(i))).join('\n');

test('✓ scan: the photo goes to Gemini with the key; every item is proposed as an estimate, ticked, and nothing changes before Approve; Approve saves and holds after reopening', async () => {
  const storage = new MemoryStorage();
  const fetch = fakeGemini(SHELF);
  const { store, scanner, approve } = await openScanner(storage, fetch);
  store.pantry.add({ name: 'Rice', quantity: '2 kg' });

  const result = await scanner.scan(PHOTO);
  assert.equal(result.error, undefined);

  assert.equal(fetch.requests.length, 1);
  const { url, init, body } = fetch.requests[0];
  assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
  assert.equal(init.headers['x-goog-api-key'], 'test-key');
  assert.ok(!url.includes('test-key'), 'the key is not in the URL');
  const image = body.contents.flatMap((c) => c.parts).find((p) => p.inlineData);
  assert.deepEqual(image.inlineData, { mimeType: 'image/jpeg', data: PHOTO.data });

  assert.deepEqual(result.rows.map((r) => [r.name, r.quantity, r.estimate, r.include, r.from ?? null]), [
    ['Milk', '1 L', true, true, null],
    ['Eggs', '6', true, true, null],
    ['Rice', '1 kg', true, true, '2 kg'],
  ], 'an item already in the pantry uses its pantry name and shows its current quantity');
  assert.deepEqual(pantryView(store), [{ name: 'Rice', quantity: '2 kg' }], 'nothing is saved before Approve');

  const saved = approve(result.rows);
  assert.equal(saved.ok, true);
  const reopened = await openApp(storage);
  assert.deepEqual(pantryView(reopened), [
    { name: 'Rice', quantity: '1 kg' },
    { name: 'Milk', quantity: '1 L' },
    { name: 'Eggs', quantity: '6' },
  ]);
  assert.ok(!allStored(storage).includes(PHOTO.data), 'the photo is never stored');
  assert.ok(!reopened.exportData().includes(PHOTO.data), 'the photo is never in a backup');
});

test('✓ scan: untick an item and edit a quantity; Approve saves only the ticked items as edited', async () => {
  const storage = new MemoryStorage();
  const { store, scanner, approve } = await openScanner(storage, fakeGemini(SHELF));
  store.pantry.add({ name: 'Rice', quantity: '2 kg' });

  const { rows } = await scanner.scan(PHOTO);
  const edited = rows.map((r) => {
    if (r.name === 'Eggs') return { ...r, include: false };
    if (r.name === 'Milk') return { ...r, quantity: '2 L' };
    return r;
  });
  assert.equal(approve(edited).ok, true);
  assert.deepEqual(pantryView(await openApp(storage)), [
    { name: 'Rice', quantity: '1 kg' },
    { name: 'Milk', quantity: '2 L' },
  ]);
});

test('✗ scan: Cancel (never approving) changes nothing', async () => {
  const storage = new MemoryStorage();
  const { store, scanner } = await openScanner(storage, fakeGemini(SHELF));
  store.pantry.add({ name: 'Rice', quantity: '2 kg' });
  const result = await scanner.scan(PHOTO);
  assert.ok(result.rows.length);
  assert.deepEqual(pantryView(await openApp(storage)), [{ name: 'Rice', quantity: '2 kg' }]);
});

test('✗ scan: a ticked item with an empty name, or two ticked items with the same name, saves nothing', async () => {
  const storage = new MemoryStorage();
  const { store, scanner, approve } = await openScanner(storage, fakeGemini(SHELF));
  store.pantry.add({ name: 'Rice', quantity: '2 kg' });
  const { rows } = await scanner.scan(PHOTO);

  const blank = rows.map((r) => (r.name === 'Eggs' ? { ...r, name: '   ' } : r));
  const noName = approve(blank);
  assert.equal(noName.ok, false);
  assert.match(noName.error, /name is needed/i);

  const twins = rows.map((r) => (r.name === 'Eggs' ? { ...r, name: 'milk' } : r));
  const twice = approve(twins);
  assert.equal(twice.ok, false);
  assert.match(twice.error, /milk/i);
  assert.match(twice.error, /same name|twice/i);

  assert.deepEqual(pantryView(await openApp(storage)), [{ name: 'Rice', quantity: '2 kg' }], 'nothing was saved');

  // The same rows are fine once the bad one is unticked.
  const fixed = blank.map((r) => (r.name.trim() ? r : { ...r, include: false }));
  assert.equal(approve(fixed).ok, true);
  assert.deepEqual(pantryView(await openApp(storage)).map((i) => i.name), ['Rice', 'Milk']);
});

test('✗ scan: renaming a new item to "rice" while "Rice" is in the pantry replaces its quantity instead of adding a duplicate', async () => {
  const storage = new MemoryStorage();
  const { store, scanner, approve } = await openScanner(storage, fakeGemini([{ name: 'Basmati', amount: 500, unit: 'g' }]));
  store.pantry.add({ name: 'Rice', quantity: '2 kg' });
  const { rows } = await scanner.scan(PHOTO);
  assert.equal(rows[0].from ?? null, null, 'Basmati is new');

  assert.equal(approve([{ ...rows[0], name: 'rice' }]).ok, true);
  assert.deepEqual(pantryView(await openApp(storage)), [{ name: 'Rice', quantity: '500 g' }]);
});

test('✗ scan: with no key it says one is needed in Settings and calls nothing', async () => {
  const storage = new MemoryStorage();
  const fetch = fakeGemini(SHELF);
  const { scanner } = await openScanner(storage, fetch, { key: '' });
  const result = await scanner.scan(PHOTO);
  assert.match(result.error, /key/i);
  assert.match(result.error, /Settings/);
  assert.equal(fetch.requests.length, 0);
});

test('✗ scan: offline it says it needs a connection and changes nothing', async () => {
  const storage = new MemoryStorage();
  const offline = async () => { throw new TypeError('Failed to fetch'); };
  const { store, scanner } = await openScanner(storage, offline);
  store.pantry.add({ name: 'Rice', quantity: '2 kg' });
  const result = await scanner.scan(PHOTO);
  assert.match(result.error, /internet|connection|offline/i);
  assert.deepEqual(pantryView(await openApp(storage)), [{ name: 'Rice', quantity: '2 kg' }]);
});

test('✗ scan: a photo with no food, or an answer the app cannot read, says so and changes nothing', async () => {
  for (const answer of [[], 'not json at all', '{"items": "nope"}']) {
    const storage = new MemoryStorage();
    const { store, scanner } = await openScanner(storage, fakeGemini(answer));
    store.pantry.add({ name: 'Rice', quantity: '2 kg' });
    const result = await scanner.scan(PHOTO);
    assert.ok(result.error, `an error for ${JSON.stringify(answer)}`);
    assert.equal(result.rows, undefined);
    assert.deepEqual(pantryView(await openApp(storage)), [{ name: 'Rice', quantity: '2 kg' }]);
  }
});

test('✗ scan: the pantry changed between the screen and Approve; nothing is saved and the user is told to scan again', async () => {
  const storage = new MemoryStorage();
  const { store, scanner, approve } = await openScanner(storage, fakeGemini(SHELF));
  const rice = store.pantry.add({ name: 'Rice', quantity: '2 kg' }).item;
  const { rows } = await scanner.scan(PHOTO);

  store.pantry.update(rice.id, { quantity: '3 kg' });
  const result = approve(rows);
  assert.equal(result.ok, false);
  assert.match(result.error, /scan again/i);
  assert.deepEqual(pantryView(await openApp(storage)), [{ name: 'Rice', quantity: '3 kg' }]);
});

test('✓ scan: Gemini asks for name, amount and unit per item, and an unknown amount gives an empty quantity', async () => {
  const storage = new MemoryStorage();
  const fetch = fakeGemini([{ name: 'Jam', amount: null, unit: '' }, { name: '  ', amount: 1, unit: '' }]);
  const { scanner } = await openScanner(storage, fetch);
  const { rows } = await scanner.scan(PHOTO);
  assert.deepEqual(rows.map((r) => [r.name, r.quantity]), [['Jam', '']], 'nameless items are dropped');

  const schema = fetch.requests[0].body.generationConfig.responseSchema;
  const item = schema.properties.items.items;
  assert.deepEqual([...item.required].sort(), ['amount', 'name', 'unit']);
});

test('✓ scan: the photo is shrunk so its longest side is at most 1024 pixels, keeping its shape', async () => {
  const { fitSize } = await import('../src/scan.js');
  assert.deepEqual(fitSize(4032, 3024), { width: 1024, height: 768 });
  assert.deepEqual(fitSize(3024, 4032), { width: 768, height: 1024 });
  assert.deepEqual(fitSize(800, 600), { width: 800, height: 600 }, 'a small photo is not made bigger');
});
