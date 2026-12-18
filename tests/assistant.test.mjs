// requirements.md §9 AI assistant
// Gemini is faked here: it returns scripted tool calls, so these tests check the
// app's side (the math, the approval step, the key) with no real key or network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, MemoryStorage } from './helpers.mjs';

async function openAssistant(storage, fetch, { key = 'test-key' } = {}) {
  const { createAssistant, createSettings } = await import('../src/assistant.js');
  const store = await openApp(storage);
  const settings = createSettings(storage);
  if (key) settings.setKey(key);
  return { store, settings, assistant: createAssistant({ store, settings, fetch }) };
}

// A fake Gemini API. Each reply is the list of parts the model answers with, in order.
function fakeGemini(replies) {
  const fn = async (url, init) => {
    fn.requests.push({ url, init, body: JSON.parse(init.body) });
    const parts = replies[fn.requests.length - 1];
    if (!parts) throw new Error('fake Gemini ran out of replies');
    return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts } }] }), { status: 200 });
  };
  fn.requests = [];
  return fn;
}

const call = (name, args) => ({ functionCall: { name, args } });
const say = (text) => ({ text });
const pantryView = (store) => store.pantry.list().map(({ name, quantity }) => ({ name, quantity }));
const lines = (proposal) => proposal.changes.map((c) => `${c.name}: ${c.from} → ${c.to}`);

// The last tool result the app sent back to Gemini.
function lastToolResult(fetch) {
  const { contents } = fetch.requests.at(-1).body;
  const parts = contents.at(-1).parts.filter((p) => p.functionResponse);
  return parts.at(-1).functionResponse.response;
}

function seed(store, flour = '200 g flour') {
  store.recipes.add({ title: 'Pancakes', ingredients: `2 eggs\n${flour}`, servings: '4' });
  store.pantry.add({ name: 'Eggs', quantity: '6' });
  store.pantry.add({ name: 'Flour', quantity: '1 kg' });
}

test('✓ assistant: "I made pancakes" shows Eggs 6 → 4 and Flour 1 kg → 800 g; Approve saves; holds after reopening', async () => {
  const storage = new MemoryStorage();
  const fetch = fakeGemini([
    [call('get_recipe', { title: 'pancakes' })],
    [call('propose_pantry_use', { recipe_title: 'Pancakes', items: [
      { name: 'eggs', amount: 2, unit: '' },
      { name: 'flour', amount: 200, unit: 'g' },
    ] })],
    [say('Here is what I would take out of the pantry.')],
  ]);
  const { store, assistant } = await openAssistant(storage, fetch);
  seed(store);

  const turn = await assistant.send('I made pancakes');
  assert.equal(turn.error, undefined);

  // Gemini gets exactly the two tools, and the app answers get_recipe from the recipe.
  const tools = fetch.requests[0].body.tools[0].functionDeclarations.map((t) => t.name);
  assert.deepEqual(tools.sort(), ['get_recipe', 'propose_pantry_use']);
  const recipe = fetch.requests[1].body.contents.at(-1).parts[0].functionResponse.response;
  assert.equal(recipe.found, true);
  assert.equal(recipe.title, 'Pancakes');
  assert.match(recipe.ingredients, /200 g flour/);

  assert.ok(turn.proposal, 'the approval screen should appear');
  assert.deepEqual(lines(turn.proposal), ['Eggs: 6 → 4', 'Flour: 1 kg → 800 g']);
  assert.deepEqual(pantryView(store), [{ name: 'Eggs', quantity: '6' }, { name: 'Flour', quantity: '1 kg' }],
    'nothing is saved before Approve');

  assert.equal(assistant.approve(turn.proposal).ok, true);
  const reopened = await openApp(storage);
  assert.deepEqual(pantryView(reopened), [{ name: 'Eggs', quantity: '4' }, { name: 'Flour', quantity: '800 g' }]);
});

test('✗ assistant: no amount for flour; the app does not guess, Gemini asks, and the approval screen appears only after the answer', async () => {
  const storage = new MemoryStorage();
  const fetch = fakeGemini([
    [call('get_recipe', { title: 'Pancakes' })],
    [call('propose_pantry_use', { recipe_title: 'Pancakes', items: [
      { name: 'eggs', amount: 2, unit: '' },
      { name: 'flour', amount: null, unit: '' },
    ] })],
    [say('How much flour did you use?')],
    // the user answers "200 g"
    [call('propose_pantry_use', { recipe_title: 'Pancakes', items: [
      { name: 'eggs', amount: 2, unit: '' },
      { name: 'flour', amount: 200, unit: 'g' },
    ] })],
    [say('Thanks, please check the changes.')],
  ]);
  const { store, assistant } = await openAssistant(storage, fetch);
  seed(store, 'flour');
  const before = pantryView(store);

  const first = await assistant.send('I made pancakes');
  assert.equal(first.proposal, null, 'no approval screen while an amount is missing');
  assert.equal(first.reply, 'How much flour did you use?');
  const problems = lastToolResult(fetch).problems;
  assert.ok(problems.some((p) => /flour/i.test(p.name)), 'the app tells Gemini what it could not work out');
  assert.deepEqual(pantryView(store), before);

  const second = await assistant.send('200 g');
  assert.deepEqual(lines(second.proposal), ['Eggs: 6 → 4', 'Flour: 1 kg → 800 g']);
  assert.deepEqual(pantryView(store), before, 'still nothing saved before Approve');
});

test('✗ assistant: Cancel on the approval screen changes nothing', async () => {
  const storage = new MemoryStorage();
  const fetch = fakeGemini([
    [call('propose_pantry_use', { items: [{ name: 'Eggs', amount: 2, unit: '' }] })],
    [say('Please check.')],
  ]);
  const { store, assistant } = await openAssistant(storage, fetch);
  seed(store);
  const before = pantryView(store);

  const turn = await assistant.send('I used 2 eggs');
  assert.ok(turn.proposal);
  assistant.cancel(turn.proposal);
  assert.deepEqual(pantryView(await openApp(storage)), before);
});

test('✓ assistant: the app scales by servings cooked and converts between units', async () => {
  const fetch = fakeGemini([
    [call('propose_pantry_use', { recipe_title: 'Pancakes', servings_cooked: 8, items: [
      { name: 'Eggs', amount: 2, unit: '' },
      { name: 'Flour', amount: 0.2, unit: 'kg' },
    ] })],
    [say('Please check.')],
  ]);
  const { store, assistant } = await openAssistant(new MemoryStorage(), fetch);
  seed(store);

  const turn = await assistant.send('I made a double batch of pancakes');
  assert.deepEqual(lines(turn.proposal), ['Eggs: 6 → 2', 'Flour: 1 kg → 600 g']);
});

test('✗ assistant: items not in the pantry, too little left, or units that do not match go back to Gemini with no approval screen', async () => {
  const fetch = fakeGemini([
    [call('propose_pantry_use', { items: [
      { name: 'Butter', amount: 50, unit: 'g' },
      { name: 'Eggs', amount: 10, unit: '' },
      { name: 'Flour', amount: 1, unit: 'cup' },
    ] })],
    [say('A few things need checking.')],
  ]);
  const { store, assistant } = await openAssistant(new MemoryStorage(), fetch);
  seed(store);
  const before = pantryView(store);

  const turn = await assistant.send('I baked a cake');
  assert.equal(turn.proposal, null);
  const names = lastToolResult(fetch).problems.map((p) => p.name).sort();
  assert.deepEqual(names, ['Butter', 'Eggs', 'Flour']);
  assert.deepEqual(pantryView(store), before);
});

test('✗ assistant: the pantry changed before Approve; nothing is saved and the user is told', async () => {
  const fetch = fakeGemini([
    [call('propose_pantry_use', { items: [{ name: 'Eggs', amount: 2, unit: '' }] })],
    [say('Please check.')],
  ]);
  const { store, assistant } = await openAssistant(new MemoryStorage(), fetch);
  seed(store);
  const turn = await assistant.send('I used 2 eggs');

  const eggs = store.pantry.find('eggs');
  store.pantry.update(eggs.id, { quantity: '12' });
  const result = assistant.approve(turn.proposal);
  assert.equal(result.ok, false);
  assert.ok(result.error);
  assert.equal(store.pantry.find('eggs').quantity, '12');
});

test('✗ assistant: with no key it says one is needed in Settings and calls nothing', async () => {
  const fetch = fakeGemini([]);
  const { store, assistant } = await openAssistant(new MemoryStorage(), fetch, { key: null });
  seed(store);
  const before = pantryView(store);

  const turn = await assistant.send('I made pancakes');
  assert.match(turn.error, /key/i);
  assert.match(turn.error, /Settings/);
  assert.equal(fetch.requests.length, 0);
  assert.deepEqual(pantryView(store), before);
});

test('✗ assistant: offline it says it needs a connection and changes nothing', async () => {
  const offline = async () => { throw new TypeError('Failed to fetch'); };
  const { store, assistant } = await openAssistant(new MemoryStorage(), offline);
  seed(store);
  const before = pantryView(store);

  const turn = await assistant.send('I made pancakes');
  assert.match(turn.error, /connection/i);
  assert.deepEqual(pantryView(store), before);
});

test('✓ assistant: the key stays in this browser only; it is sent only to Gemini, in a header, and never in a backup', async () => {
  const storage = new MemoryStorage();
  const fetch = fakeGemini([[say('Hi!')]]);
  const { store, settings, assistant } = await openAssistant(storage, fetch, { key: 'SECRET-KEY-123' });
  seed(store);

  await assistant.send('hello');
  const { url, init } = fetch.requests[0];
  assert.match(new URL(url).hostname, /^generativelanguage\.googleapis\.com$/);
  assert.ok(!url.includes('SECRET-KEY-123'), 'the key is not put in the URL');
  assert.equal(init.headers['x-goog-api-key'], 'SECRET-KEY-123');
  assert.ok(!init.body.includes('SECRET-KEY-123'), 'the key is not sent to the model as text');

  assert.ok(!store.exportData().includes('SECRET-KEY-123'), 'the key is not in a backup');

  // Importing a backup leaves the key alone.
  assert.equal(store.importData(store.exportData(), () => true).ok, true);
  assert.equal(settings.getKey(), 'SECRET-KEY-123');

  settings.clearKey();
  assert.equal(settings.getKey(), '');
  assert.ok(![...Array(storage.length).keys()].some((i) => storage.getItem(storage.key(i)).includes('SECRET-KEY-123')));
});

test('✗ assistant: when Gemini takes too long it stops waiting, says so, and changes nothing', async () => {
  // Never answers, but stops when the app gives up, like a real fetch.
  const hang = (url, init) => new Promise((resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  });
  const { createAssistant, createSettings } = await import('../src/assistant.js');
  const storage = new MemoryStorage();
  const store = await openApp(storage);
  const settings = createSettings(storage);
  settings.setKey('test-key');
  seed(store);
  const before = pantryView(store);
  const assistant = createAssistant({ store, settings, fetch: hang, timeoutMs: 50 });

  const started = Date.now();
  const turn = await assistant.send('I made pancakes');
  assert.ok(Date.now() - started < 2000, 'gives up instead of waiting forever');
  assert.match(turn.error, /too long/i);
  assert.equal(turn.proposal, null);
  assert.deepEqual(pantryView(store), before);
});

test('✗ assistant: an unexpected tool call from Gemini gives an error message instead of getting stuck', async () => {
  const fetch = fakeGemini([
    [call('propose_pantry_use', { items: [{ name: 'Eggs', amount: 2, unit: 5 }] })],
    [say('Please check.')],
  ]);
  const { store, assistant } = await openAssistant(new MemoryStorage(), fetch);
  seed(store);
  const turn = await assistant.send('I used 2 eggs');
  assert.ok(turn.error || turn.reply !== undefined, 'send always finishes with a reply or an error');
});

test('✗ assistant: Gemini refusing the request shows its reason, not a key error', async () => {
  const fetch = async () => new Response(JSON.stringify({ error: { message: 'Invalid value at contents[0]' } }), { status: 400 });
  const { assistant } = await openAssistant(new MemoryStorage(), fetch);
  const turn = await assistant.send('hello');
  assert.match(turn.error, /Invalid value at contents\[0\]/);
  assert.doesNotMatch(turn.error, /key/i);
});
