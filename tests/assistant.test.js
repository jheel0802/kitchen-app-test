// Tests for must-have 7 in requirements.md: the Gemini assistant.
// Gemini is never called here. A pretend Gemini gives fixed answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAssistant, MESSAGES, ENDPOINT } from '../src/assistant.js';

const data = {
  version: 1,
  recipes: [{ id: 'r1', title: 'Pesto pasta', servings: 2, steps: '', ingredients: [{ name: 'pasta', amount: 200, unit: 'g' }] }],
  pantry: [{ id: 'p1', name: 'pasta', amount: 500, unit: 'g' }],
};
const KEY = 'sample-key-for-tests-1234';

function reply(parts, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => ({ candidates: [{ content: { role: 'model', parts } }] }) };
}

function pretendGemini(answers) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    return answers.shift();
  };
  return { fetchImpl, calls };
}

test('with no key it asks you to add one', async () => {
  const result = await runAssistant({ text: 'I cooked', key: '', data });
  assert.equal(result.text, MESSAGES.noKey);
});

test('with wifi off it says it needs the internet', async () => {
  const result = await runAssistant({ text: 'I cooked', key: KEY, data, online: false });
  assert.equal(result.text, MESSAGES.offline);
});

test('"I just cooked the pesto pasta for 2" ends in a proposal, and nothing changes', async () => {
  const before = structuredClone(data);
  const { fetchImpl, calls } = pretendGemini([
    reply([{ functionCall: { name: 'find_recipe', args: { query: 'pesto pasta' } } }]),
    reply([{ functionCall: { name: 'cook_recipe', args: { recipe_id: 'r1', servings: 2 } } }]),
    reply([{ text: 'Ready to approve: pasta goes from 500 g to 300 g.' }]),
  ]);
  const result = await runAssistant({ text: 'I just cooked the pesto pasta for 2', key: KEY, data, fetchImpl });
  assert.equal(result.text, 'Ready to approve: pasta goes from 500 g to 300 g.');
  assert.equal(result.proposals.length, 1);
  assert.equal(result.proposals[0].changes[0].after, 300);
  assert.deepEqual(data, before);
  assert.equal(calls.length, 3);
  assert.equal(calls[1].body.contents.at(-1).parts[0].functionResponse.response.found, true);
});

test('the key goes in a header, never in the address', async () => {
  const { fetchImpl, calls } = pretendGemini([reply([{ text: 'Hi' }])]);
  await runAssistant({ text: 'hello', key: KEY, data, fetchImpl });
  assert.equal(calls[0].url, ENDPOINT);
  assert.equal(calls[0].url.includes(KEY), false);
  assert.equal(calls[0].options.headers['x-goog-api-key'], KEY);
});

test('only what you typed is sent, not your whole pantry', async () => {
  const { fetchImpl, calls } = pretendGemini([reply([{ text: 'Hi' }])]);
  await runAssistant({ text: 'hello', key: KEY, data, fetchImpl });
  assert.equal(JSON.stringify(calls[0].body.contents).includes('500'), false);
});

test('problems with Gemini give plain messages', async () => {
  const cases = [[403, MESSAGES.badKey], [429, MESSAGES.busy], [500, MESSAGES.failed]];
  for (const [status, message] of cases) {
    const { fetchImpl } = pretendGemini([{ ok: false, status, json: async () => ({ error: { message: 'API key not valid' } }) }]);
    const result = await runAssistant({ text: 'hello', key: KEY, data, fetchImpl });
    assert.equal(result.text, message);
  }
  const result = await runAssistant({ text: 'hello', key: KEY, data, fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
  assert.equal(result.text, MESSAGES.unreachable);
});
