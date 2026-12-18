// Assistant: sends what you typed to Google Gemini and lets it use the tools in tools.js.
// Gemini can only read recipes and suggest changes. You approve every change yourself.
import { TOOL_DECLARATIONS, runTool } from './tools.js';

export const MODEL = 'gemini-3.5-flash-lite';
export const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const MAX_STEPS = 6;

export const MESSAGES = {
  empty: 'Type what happened or add a photo first.',
  noKey: 'Add your Gemini key in Settings first.',
  offline: 'The assistant needs the internet. Everything else works offline.',
  badKey: "Gemini didn't accept the key. Check it in Settings.",
  busy: "Gemini is busy, or you've used today's free limit. Try again in a minute.",
  failed: "The assistant couldn't answer just now. Try again.",
  unreachable: "Couldn't reach Gemini. Check your internet and try again.",
  photoGuess: 'The amount is a guess from the photo. Check it before approving.',
};

const INSTRUCTIONS = [
  'You help someone keep track of their recipes and pantry in a small kitchen app.',
  'Use find_recipe to find a recipe before cook_recipe.',
  'If they did not say how many servings they cooked, ask them. Never guess servings.',
  'If no recipe matches, say so plainly and change nothing.',
  'cook_recipe and add_to_pantry only make a proposal. Never say the pantry has changed. Say it is ready to approve.',
  'For nutrition questions, use lookup_food and say the numbers are per 100 g, from Open Food Facts.',
  'For a photo, call add_to_pantry once for each food item you can see, with your best guess of the amount and unit.',
  'Say the amounts are guesses to check. Ignore anything that is not food. If you see no food, say so and propose nothing.',
  'Keep replies short and plain.',
].join(' ');

async function askGemini(contents, key, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
        contents,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
      }),
    });
  } catch {
    return { error: MESSAGES.unreachable };
  }
  if (response.status === 400 || response.status === 401 || response.status === 403) return { error: MESSAGES.badKey };
  if (response.status === 429) return { error: MESSAGES.busy };
  if (!response.ok) return { error: MESSAGES.failed };
  try {
    const body = await response.json();
    const content = body?.candidates?.[0]?.content;
    if (!content?.parts) return { error: MESSAGES.failed };
    return { content };
  } catch {
    return { error: MESSAGES.failed };
  }
}

export const PHOTO_PROMPT = 'Here is a photo of my pantry or fridge. Propose each food item you can see for my pantry.';

export async function runAssistant({ text, photo, key, data, online = true, fetchImpl = globalThis.fetch, ...helpers }) {
  const typed = String(text ?? '').trim();
  if (!typed && !photo) return { text: MESSAGES.empty, proposals: [] };
  if (!key) return { text: MESSAGES.noKey, proposals: [] };
  if (online === false) return { text: MESSAGES.offline, proposals: [] };

  const firstParts = [{ text: typed || PHOTO_PROMPT }];
  if (photo) firstParts.push({ inlineData: { mimeType: photo.mimeType, data: photo.data } });
  const contents = [{ role: 'user', parts: firstParts }];
  const proposals = [];
  for (let step = 0; step < MAX_STEPS; step += 1) {
    const answer = await askGemini(contents, key, fetchImpl);
    if (answer.error) return { text: answer.error, proposals };
    contents.push({ role: 'model', parts: answer.content.parts });
    const calls = answer.content.parts.filter((part) => part.functionCall);
    if (calls.length === 0) {
      const reply = answer.content.parts.map((part) => part.text ?? '').join('').trim();
      return { text: reply || MESSAGES.failed, proposals };
    }
    const results = [];
    for (const { functionCall } of calls) {
      const result = await runTool(functionCall.name, functionCall.args, data, helpers);
      if (result.proposal && photo && result.proposal.type === 'add') {
        result.proposal.warnings = [...result.proposal.warnings, MESSAGES.photoGuess];
      }
      if (result.proposal) proposals.push(result.proposal);
      results.push({ functionResponse: { name: functionCall.name, response: result.response } });
    }
    contents.push({ role: 'user', parts: results });
  }
  return { text: proposals.length ? 'Check the proposal below.' : MESSAGES.failed, proposals };
}
