// Tests for the pantry photo in requirements.md: a pantry photo goes to Gemini.
// Gemini is never called here. A pretend Gemini gives fixed answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAssistant, MESSAGES, PHOTO_PROMPT } from '../src/assistant.js';
import { fitSize } from '../src/photo.js';

const data = { version: 1, recipes: [], pantry: [{ id: 'p1', name: 'rice', amount: 500, unit: 'g' }] };
const KEY = 'sample-key-for-tests-1234';
const PHOTO = { mimeType: 'image/jpeg', data: 'c2FtcGxlLXBob3Rv' };

function reply(parts) {
  return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { role: 'model', parts } }] }) };
}

function pretendGemini(answers) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push(JSON.parse(options.body));
    return answers.shift();
  };
  return { fetchImpl, calls };
}

test('a big photo is shrunk so its longest side is 1024', () => {
  assert.deepEqual(fitSize(4032, 3024), { width: 1024, height: 768 });
  assert.deepEqual(fitSize(3000, 4000), { width: 768, height: 1024 });
});

test('a small photo is never made bigger', () => {
  assert.deepEqual(fitSize(640, 480), { width: 640, height: 480 });
});

test('with no text and no photo it asks for one', async () => {
  const result = await runAssistant({ text: '', key: KEY, data });
  assert.equal(result.text, MESSAGES.empty);
});

test('a photo alone is sent to Gemini with a short request', async () => {
  const { fetchImpl, calls } = pretendGemini([reply([{ text: 'I see no food in this photo.' }])]);
  const result = await runAssistant({ text: '', photo: PHOTO, key: KEY, data, fetchImpl });
  const parts = calls[0].contents[0].parts;
  assert.equal(parts[0].text, PHOTO_PROMPT);
  assert.deepEqual(parts[1].inlineData, PHOTO);
  assert.equal(result.text, 'I see no food in this photo.');
  assert.equal(result.proposals.length, 0);
});

test('each item in a pantry photo becomes its own proposal, marked as a guess, and nothing changes', async () => {
  const before = structuredClone(data);
  const { fetchImpl } = pretendGemini([
    reply([
      { functionCall: { name: 'add_to_pantry', args: { name: 'rice', amount: 1, unit: 'bag' } } },
      { functionCall: { name: 'add_to_pantry', args: { name: 'lentils', amount: 2, unit: 'cans' } } },
    ]),
    reply([{ text: 'Two items are ready to approve. The amounts are guesses.' }]),
  ]);
  const result = await runAssistant({ text: '', photo: PHOTO, key: KEY, data, fetchImpl });
  assert.equal(result.proposals.length, 2);
  for (const proposal of result.proposals) assert.ok(proposal.warnings.includes(MESSAGES.photoGuess));
  assert.deepEqual(data, before);
});

test('typed requests without a photo are not marked as guesses', async () => {
  const { fetchImpl } = pretendGemini([
    reply([{ functionCall: { name: 'add_to_pantry', args: { name: 'rice', amount: 1, unit: 'kg' } } }]),
    reply([{ text: 'Ready to approve.' }]),
  ]);
  const result = await runAssistant({ text: 'I bought 1 kg rice', key: KEY, data, fetchImpl });
  assert.equal(result.proposals[0].warnings.includes(MESSAGES.photoGuess), false);
});
