// Scan the pantry from a photo (requirements.md §10). The photo is shrunk in the
// browser, sent once to Gemini, and then dropped: it is never saved anywhere.
// Gemini only lists what it sees; the user approves every change on screen.
import { API, reasonFrom, failure } from './assistant.js';
import { normalize } from './collection.js';

export const MAX_SIDE = 1024;
// Looking at a photo of a full shelf takes Gemini longer than a chat message,
// so a scan gets its own, longer limit.
export const SCAN_TIMEOUT_MS = 90000;
// Listing what is on a shelf needs little reasoning, and Gemini's thinking is most
// of the wait, so scans ask for less of it.
export const LOW_THINKING = { thinkingLevel: 'low' };
const MAX_ITEMS = 60;

// The size to shrink a photo to: longest side at most `max`, same shape, never bigger.
export function fitSize(width, height, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// Browser only. Turns the picked photo into a small JPEG, kept in memory only.
// Returns { mimeType, data } with data in base64, or throws if it isn't a photo.
export async function shrinkPhoto(file, { max = MAX_SIDE, quality = 0.7 } = {}) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode(); // the browser turns the photo upright from its camera data
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('not a photo');
    const { width, height } = fitSize(img.naturalWidth, img.naturalHeight, max);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    canvas.width = 0; // frees the pixels
    canvas.height = 0;
    return { mimeType: 'image/jpeg', data: dataUrl.slice(dataUrl.indexOf(',') + 1) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const SYSTEM = `You list the food in a photo of a kitchen shelf, cupboard or fridge.
- List each kind of food item once, with the total amount you can see.
- For each give a short plain name (like "Milk", "Eggs", "Rice"), the amount as a number, and the unit: "g", "kg", "mL", "L", or "" for a count (like 6 eggs or 3 apples).
- Amounts are estimates from the photo. If you cannot tell the amount at all, use null.
- If an item is the same food as one of the pantry names given, use that pantry name exactly.
- Leave out things that are not food, such as dishes, appliances or cleaning products.
- If there is no food in the photo, return an empty list.`;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          amount: { type: 'number', nullable: true, description: 'An estimate; null if it cannot be told.' },
          unit: { type: 'string', description: 'g, kg, mL, L, or empty for a count.' },
        },
        required: ['name', 'amount', 'unit'],
      },
    },
  },
  required: ['items'],
};

const formatNumber = (n) => String(Math.round(n * 100) / 100);

function quantityText(amount, unit) {
  const n = amount === null || amount === '' ? NaN : Number(amount);
  if (!(n > 0) || !Number.isFinite(n)) return '';
  const u = String(unit ?? '').trim();
  return u ? `${formatNumber(n)} ${u}` : formatNumber(n);
}

// Gemini's answer -> [{ name, amount, unit }], or null if it can't be read.
function readItems(content) {
  const text = (content?.parts ?? []).filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim()
    .replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  return Array.isArray(data?.items) ? data.items : null;
}

// One row per food item, each named once. The same food seen twice in the same
// unit is added up; otherwise the first one counts.
function toRows(store, items) {
  const byName = new Map();
  for (const entry of items) {
    if (!entry || typeof entry !== 'object') continue;
    const name = String(entry.name ?? '').trim();
    if (!name) continue;
    const pantryItem = store.pantry.find(name);
    const key = normalize(name);
    const amount = Number(entry.amount);
    const unit = String(entry.unit ?? '').trim();
    const seen = byName.get(key);
    if (seen) {
      if (amount > 0 && seen.amount > 0 && normalize(unit) === normalize(seen.unit)) seen.amount += amount;
      continue;
    }
    if (byName.size >= MAX_ITEMS) break;
    byName.set(key, { name: pantryItem?.name ?? name, amount, unit, pantryItem });
  }
  return [...byName.values()].map(({ name, amount, unit, pantryItem }) => ({
    name,
    quantity: quantityText(amount, unit),
    estimate: true,
    include: true,
    matchId: pantryItem?.id ?? null, // the pantry item it matched when shown
    from: pantryItem ? pantryItem.quantity ?? '' : null, // its quantity when shown
  }));
}

// What a row will do on Approve, for the approval screen: new, or already in the pantry.
export function rowStatus(store, name) {
  const item = String(name ?? '').trim() ? store.pantry.find(name) : undefined;
  if (!item) return { isNew: true, text: 'new' };
  return { isNew: false, text: item.quantity ? `in the pantry: ${item.quantity}` : 'in the pantry' };
}

// Saves the ticked rows. Checks every row first, so one bad row saves nothing.
// New names are added; a name already in the pantry has its quantity replaced.
export function applyScan(store, rows) {
  const fail = (error) => ({ ok: false, error });
  const picked = (Array.isArray(rows) ? rows : []).filter((r) => r?.include);
  if (!picked.length) return fail('Nothing is ticked. Tick the items to save, or tap Cancel.');

  const names = new Map();
  const plan = [];
  for (const row of picked) {
    const name = String(row.name ?? '').trim();
    const quantity = String(row.quantity ?? '').trim();
    if (!name) return fail('A name is needed for every ticked item. Nothing was saved.');
    const key = normalize(name);
    if (names.has(key)) {
      return fail(`Two ticked items have the same name ("${names.get(key)}" and "${name}"). Rename or untick one. Nothing was saved.`);
    }
    names.set(key, name);

    const existing = store.pantry.find(name);
    if (existing && row.matchId === existing.id && (existing.quantity ?? '') !== row.from) {
      return fail(`The pantry changed since this scan (${existing.name} is now ${existing.quantity || 'without a quantity'}). Nothing was saved. Scan again.`);
    }
    if (existing) {
      // An unknown amount leaves the pantry's quantity as it is.
      if (quantity && quantity !== existing.quantity) plan.push(() => store.pantry.update(existing.id, { quantity }));
    } else {
      plan.push(() => store.pantry.add({ name, quantity }));
    }
  }

  for (const step of plan) {
    const result = step();
    if (!result.ok) return result;
  }
  return { ok: true };
}

// fetch is passed in so tests can stand in for Gemini.
export function createScanner({ store, settings, fetch = globalThis.fetch.bind(globalThis), timeoutMs = SCAN_TIMEOUT_MS }) {
  // photo: { mimeType, data } from shrinkPhoto. Returns { rows } or { error }.
  async function scan(photo) {
    if (!photo?.data) return { error: 'Pick a photo first.' };
    const key = settings.getKey();
    if (!key) return { error: 'Scanning needs a Gemini key. Add one in Settings.' };
    const model = settings.getModel();
    const pantryNames = store.pantry.list().map((i) => i.name);

    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), timeoutMs);
    const ask = (thinking) => fetch(`${API}${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{
          role: 'user',
          parts: [
            { inlineData: { mimeType: photo.mimeType || 'image/jpeg', data: photo.data } },
            { text: `List the food in this photo.\nPantry names: ${pantryNames.length ? pantryNames.join(', ') : '(the pantry is empty)'}` },
          ],
        }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
          ...(thinking ? { thinkingConfig: LOW_THINKING } : {}),
        },
      }),
      signal: timeout.signal,
    });

    try {
      let response;
      try {
        response = await ask(true);
        // A model without this thinking setting refuses it; ask once more without it.
        if (response.status === 400) {
          const reason = await reasonFrom(response.clone());
          if (/think/i.test(reason)) response = await ask(false);
        }
      } catch {
        if (timeout.signal.aborted) return { error: 'Gemini took too long to answer. Nothing was changed. Try again.' };
        return { error: 'Scanning needs an internet connection. The rest of the app works offline.' };
      }
      if (!response.ok) return { error: failure(response.status, model, await reasonFrom(response)) };

      let content;
      try {
        content = (await response.json())?.candidates?.[0]?.content;
      } catch {
        content = null;
      }
      const items = readItems(content);
      if (!items) return { error: "Gemini's answer couldn't be read. Nothing was changed. Try again." };
      const rows = toRows(store, items);
      if (!rows.length) return { error: "Gemini didn't see any food in the photo. Nothing was changed. Try a clearer photo." };
      return { rows };
    } catch {
      if (timeout.signal.aborted) return { error: 'Gemini took too long to answer. Nothing was changed. Try again.' };
      return { error: 'Something went wrong talking to Gemini. Nothing was changed. Try again.' };
    } finally {
      clearTimeout(timer);
    }
  }

  return { scan };
}
