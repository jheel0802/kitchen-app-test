// AI assistant (requirements.md §9): the user says what they cooked, Gemini reads
// the recipe and asks questions, and the app does all the math. Nothing is saved
// until the user approves the changes on screen.
//
// The Gemini key lives in this browser's storage only, under its own key, so it is
// never part of a backup. It is sent only to Gemini, in a request header.

const SETTINGS_KEY = 'kitchen.settings.geminiKey';
const SETTINGS_MODEL = 'kitchen.settings.geminiModel';
export const DEFAULT_MODEL = 'gemini-3.8-flash';
export const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
const MAX_ROUNDS = 6; // tool calls Gemini may make for one message
export const TIMEOUT_MS = 45000; // the longest one message may take, all tool calls included

export function createSettings(storage) {
  const read = (k) => (storage.getItem(k) ?? '').trim();
  return {
    getKey: () => read(SETTINGS_KEY),
    setKey: (key) => storage.setItem(SETTINGS_KEY, String(key ?? '').trim()),
    clearKey: () => storage.removeItem(SETTINGS_KEY),
    getModel: () => read(SETTINGS_MODEL) || DEFAULT_MODEL,
    setModel: (model) => {
      const m = String(model ?? '').trim();
      if (m && m !== DEFAULT_MODEL) storage.setItem(SETTINGS_MODEL, m);
      else storage.removeItem(SETTINGS_MODEL);
    },
  };
}

// ---- Quantities and units ----------------------------------------------------

// Known units: which kind of amount they measure and how many base units each is.
const UNITS = {};
const unit = (kind, factor, show, ...names) => { for (const n of names) UNITS[n] = { kind, factor, show }; };
unit('mass', 0.001, 'mg', 'mg', 'milligram', 'milligrams');
unit('mass', 1, 'g', 'g', 'gr', 'gram', 'grams', 'gramme', 'grammes');
unit('mass', 1000, 'kg', 'kg', 'kgs', 'kilo', 'kilos', 'kilogram', 'kilograms');
unit('volume', 1, 'mL', 'ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres');
unit('volume', 1000, 'L', 'l', 'liter', 'liters', 'litre', 'litres');
unit('count', 1, '', '', 'pc', 'pcs', 'piece', 'pieces', 'x');

const singular = (word) => word.replace(/(es|s)$/, '');

// What a unit measures. A word that names the item itself ("6 eggs" of Eggs) is a count.
function unitInfo(value, itemName) {
  const text = String(value ?? '');
  const u = text.trim().toLowerCase().replace(/\.$/, '');
  if (u in UNITS) return UNITS[u];
  const item = String(itemName ?? '').trim().toLowerCase();
  if (item && (u === item || singular(u) === singular(item))) return { kind: 'count', factor: 1, show: text.trim() };
  return { kind: `other:${singular(u)}`, factor: 1, show: text.trim() };
}

// "1 kg", "800g", "1.5 L", "6", "6 eggs" -> { amount, unit }. Anything else -> null.
export function parseQuantity(text) {
  const m = String(text ?? '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!m) return null;
  return { amount: Number(m[1].replace(',', '.')), unit: m[2].trim() };
}

const formatNumber = (n) => String(Math.round(n * 100) / 100);

// A pantry amount in base units, written in the pantry's own unit, except that
// under 1 kg becomes grams and under 1 L becomes millilitres.
function formatAmount(base, info) {
  let show = info;
  if (info.show === 'kg' && base < 1000) show = UNITS.g;
  if (info.show === 'L' && base < 1000) show = UNITS.ml;
  const n = formatNumber(base / show.factor);
  return show.show ? `${n} ${show.show}` : n;
}

// ---- The math: what using these ingredients does to the pantry -----------------

// args: { recipe_title?, servings_cooked?, items: [{ name, amount, unit }] }
// Returns { changes: [{ id, name, from, to }], problems: [{ name, reason }] }.
// Changes are only offered when there are no problems.
export function planPantryUse(store, args = {}) {
  const problems = [];
  const problem = (name, reason) => problems.push({ name, reason });
  const items = Array.isArray(args.items) ? args.items : [];
  if (!items.length) problem('items', 'No ingredients were given.');

  let scale = 1;
  if (args.servings_cooked !== undefined && args.servings_cooked !== null) {
    const cooked = Number(args.servings_cooked);
    const recipe = args.recipe_title ? store.recipes.find(args.recipe_title) : undefined;
    const servings = parseQuantity(recipe?.servings)?.amount;
    if (!(cooked > 0)) problem('servings', 'Servings cooked must be a number above 0.');
    else if (!args.recipe_title) problem('servings', 'Give the recipe title so the app can scale by servings.');
    else if (!recipe) problem('servings', `There is no recipe titled "${args.recipe_title}".`);
    else if (!(servings > 0)) problem('servings', 'The recipe has no servings number, so the amounts cannot be scaled. Ask how much of each ingredient was used.');
    else scale = cooked / servings;
  }

  const used = new Map(); // pantry id -> { item, info, base, total }
  for (const entry of items) {
    const name = String(entry?.name ?? '').trim();
    if (!name) { problem('(no name)', 'An ingredient has no name.'); continue; }
    const pantryItem = store.pantry.find(name);
    if (!pantryItem) { problem(name, 'Not in the pantry.'); continue; }

    const amount = entry.amount === null || entry.amount === '' ? NaN : Number(entry.amount);
    if (!(amount > 0)) { problem(name, 'No amount was given. Ask the user how much was used.'); continue; }

    const have = parseQuantity(pantryItem.quantity);
    if (!have) {
      problem(name, pantryItem.quantity
        ? `The pantry quantity "${pantryItem.quantity}" is not a number the app can subtract from.`
        : 'The pantry has no quantity for this item.');
      continue;
    }
    const haveInfo = unitInfo(have.unit, pantryItem.name);
    const useInfo = unitInfo(entry.unit, pantryItem.name);
    if (haveInfo.kind !== useInfo.kind) {
      problem(name, `The pantry has ${pantryItem.quantity}, which cannot be compared with ${entry.unit || 'a count'}.`);
      continue;
    }

    const row = used.get(pantryItem.id) ?? { item: pantryItem, info: haveInfo, total: have.amount * haveInfo.factor, base: 0 };
    row.base += amount * useInfo.factor * scale;
    used.set(pantryItem.id, row);
  }

  const changes = [];
  for (const { item, info, total, base } of used.values()) {
    const left = total - base;
    if (left < -1e-9) { problem(item.name, `Only ${item.quantity} in the pantry.`); continue; }
    changes.push({ id: item.id, name: item.name, from: item.quantity, to: formatAmount(Math.max(0, left), info) });
  }
  return problems.length ? { changes: [], problems } : { changes, problems };
}

// Saves an approved plan. If the pantry changed since it was shown, saves nothing.
export function applyPantryUse(store, proposal) {
  const changes = proposal?.changes ?? [];
  for (const c of changes) {
    if (store.pantry.get(c.id)?.quantity !== c.from) {
      return { ok: false, error: 'The pantry changed since these changes were shown. Nothing was saved. Ask the assistant again.' };
    }
  }
  for (const c of changes) {
    const result = store.pantry.update(c.id, { quantity: c.to });
    if (!result.ok) return result;
  }
  return { ok: true };
}

// ---- Gemini ------------------------------------------------------------------

const SYSTEM = `You help update a kitchen pantry after the user cooks something.
- Use get_recipe to read the recipe the user names.
- Then call propose_pantry_use with each ingredient used: its pantry name, the amount as a number, and the unit ("g", "kg", "mL", "L", or "" for a count like 2 eggs).
- Give the amounts as the recipe states them. If the user cooked a different number of servings, pass servings_cooked and the recipe_title; the app scales. Never do the math yourself.
- If an amount is unknown, pass amount null; never guess. When the app returns problems, ask the user a short question about each one, then call propose_pantry_use again with their answers.
- The app shows the changes for the user to approve. Never say the pantry was updated; say the changes are ready to check.
- Keep replies short and plain.`;

const TOOLS = [{
  functionDeclarations: [
    {
      name: 'get_recipe',
      description: 'Returns a recipe\'s title, servings and ingredients, or says there is no recipe with that title and lists the titles there are.',
      parameters: {
        type: 'object',
        properties: { title: { type: 'string', description: 'The recipe title, any case.' } },
        required: ['title'],
      },
    },
    {
      name: 'propose_pantry_use',
      description: 'The app matches each ingredient to the pantry, scales by servings, subtracts, and shows the changes for the user to approve. Returns the changes, or the problems it could not work out.',
      parameters: {
        type: 'object',
        properties: {
          recipe_title: { type: 'string', description: 'The recipe cooked, needed when servings_cooked is given.' },
          servings_cooked: { type: 'number', description: 'Servings cooked, only if different from the recipe.' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                amount: { type: 'number', nullable: true, description: 'null if unknown.' },
                unit: { type: 'string', description: 'g, kg, mL, L, or empty for a count.' },
              },
              required: ['name', 'amount', 'unit'],
            },
          },
        },
        required: ['items'],
      },
    },
  ],
}];

// Gemini's own reason, e.g. { error: { message: 'API key not valid...' } }.
export async function reasonFrom(response) {
  try {
    return String((await response.json())?.error?.message ?? '').trim();
  } catch {
    return '';
  }
}

export function failure(status, model, reason) {
  const keyProblem = status === 401 || status === 403 || /api.?key/i.test(reason);
  if (keyProblem) return "Gemini didn't accept the key. Check it in Settings.";
  if (status === 400) return `Gemini refused the request${reason ? `: ${reason}` : '.'}`;
  if (status === 404) return `Gemini doesn't have the model "${model}". Check the model in Settings.`;
  if (status === 429) return 'Gemini is busy or the key is over its limit. Try again in a minute.';
  return `Gemini had a problem (error ${status}). Try again.`;
}

// fetch is passed in so tests can stand in for Gemini.
export function createAssistant({ store, settings, fetch = globalThis.fetch.bind(globalThis), timeoutMs = TIMEOUT_MS }) {
  let contents = []; // the conversation so far, in Gemini's format
  let note = '';     // what happened on the approval screen, told to Gemini with the next message

  const tools = {
    get_recipe({ title } = {}) {
      const recipe = store.recipes.find(title ?? '');
      if (!recipe) return { found: false, titles: store.recipes.list().map((r) => r.title) };
      return { found: true, title: recipe.title, servings: recipe.servings ?? '', ingredients: recipe.ingredients ?? '' };
    },
  };

  // Always finishes with a reply or an error, so the screen never stays on "Thinking…".
  async function send(message) {
    const saved = contents;
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), timeoutMs);
    try {
      return await talk(message, timeout.signal);
    } catch (error) {
      contents = saved;
      if (timeout.signal.aborted) return { error: 'Gemini took too long to answer. Nothing was changed. Try again.', proposal: null };
      return { error: 'Something went wrong talking to Gemini. Nothing was changed. Try again.', proposal: null };
    } finally {
      clearTimeout(timer);
    }
  }

  async function talk(message, signal) {
    const text = String(message ?? '').trim();
    if (!text) return { error: 'Type what you cooked first.', proposal: null };
    const key = settings.getKey();
    if (!key) return { error: 'The assistant needs a Gemini key. Add one in Settings.', proposal: null };
    const model = settings.getModel();

    const saved = contents;
    contents = [...contents, { role: 'user', parts: [{ text: note ? `${note}\n${text}` : text }] }];
    let proposal = null;

    for (let round = 0; round <= MAX_ROUNDS; round++) {
      let response;
      try {
        response = await fetch(`${API}${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents, tools: TOOLS }),
          signal,
        });
      } catch (error) {
        if (signal.aborted) throw error;
        contents = saved;
        return { error: 'The assistant needs an internet connection. The rest of the app works offline.', proposal: null };
      }
      if (!response.ok) {
        contents = saved;
        return { error: failure(response.status, model, await reasonFrom(response)), proposal: null };
      }

      let content;
      try {
        content = (await response.json())?.candidates?.[0]?.content;
      } catch {
        content = null;
      }
      if (!content?.parts?.length) {
        contents = saved;
        return { error: 'Gemini gave no answer. Try again.', proposal: null };
      }
      contents = [...contents, content];

      const calls = content.parts.filter((p) => p.functionCall).map((p) => p.functionCall);
      if (!calls.length || round === MAX_ROUNDS) {
        note = '';
        const reply = content.parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
        return { reply, proposal };
      }

      const answers = calls.map((c) => {
        let result;
        if (c.name === 'get_recipe') result = tools.get_recipe(c.args);
        else if (c.name === 'propose_pantry_use') {
          const plan = planPantryUse(store, c.args);
          if (plan.problems.length) {
            proposal = null;
            result = { ok: false, problems: plan.problems };
          } else {
            proposal = { changes: plan.changes };
            result = { ok: true, shown_for_approval: plan.changes.map((ch) => `${ch.name}: ${ch.from} → ${ch.to}`) };
          }
        } else result = { error: `There is no tool named ${c.name}.` };
        return { functionResponse: { ...(c.id ? { id: c.id } : {}), name: c.name, response: result } };
      });
      contents = [...contents, { role: 'user', parts: answers }];
    }
    return { error: 'Gemini gave no answer. Try again.', proposal: null };
  }

  return {
    send,
    approve(proposal) {
      const result = applyPantryUse(store, proposal);
      note = result.ok ? '(The user approved the last changes and they were saved.)' : '(The last changes could not be saved because the pantry had changed.)';
      return result;
    },
    cancel() {
      note = '(The user cancelled the last changes. Nothing was saved.)';
    },
    reset() {
      contents = [];
      note = '';
    },
  };
}
