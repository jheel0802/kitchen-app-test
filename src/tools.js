// Assistant tools: what Gemini is allowed to ask the app to do.
// Tools only read data or build a proposal. Nothing changes until you press Approve.
import { addPantryItem, validatePantryItem, parseAmount, formatAmount, round } from './pantry.js';
import { formatNumber } from './recipes.js';
import { normalize } from './search.js';

export const TOOL_DECLARATIONS = [
  {
    name: 'find_recipe',
    description: 'Find saved recipes whose title matches the words given. Returns each match with its id, servings and ingredients.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Words from the recipe title, like "pesto pasta".' } },
      required: ['query'],
    },
  },
  {
    name: 'cook_recipe',
    description: 'Propose taking the ingredients of a cooked recipe out of the pantry. Needs the recipe id from find_recipe and the number of servings cooked. Ask the user for servings if they did not say.',
    parameters: {
      type: 'object',
      properties: {
        recipe_id: { type: 'string' },
        servings: { type: 'integer', description: 'How many servings were cooked, from 1 to 100.' },
      },
      required: ['recipe_id', 'servings'],
    },
  },
  {
    name: 'add_to_pantry',
    description: 'Propose adding an amount of something to the pantry, for example after shopping.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        amount: { type: 'number' },
        unit: { type: 'string', description: 'Like g, kg, ml or pieces. Empty if there is no unit.' },
      },
      required: ['name', 'amount'],
    },
  },
  {
    name: 'lookup_food',
    description: 'Look up a food product in Open Food Facts and get its nutrition per 100 g, like sugar, fat, protein and calories.',
    parameters: {
      type: 'object',
      properties: { name: { type: 'string', description: 'The product name, like "Nutella".' } },
      required: ['name'],
    },
  },
];

function shortRecipe(recipe) {
  return {
    id: recipe.id,
    title: recipe.title,
    servings: recipe.servings,
    ingredients: recipe.ingredients.map((i) => ({ name: i.name, amount: i.amount, unit: i.unit })),
  };
}

export function findRecipe(data, query) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return { found: false, message: 'No recipe name was given.' };
  const matches = data.recipes.filter((recipe) => {
    const title = normalize(recipe.title);
    return words.every((word) => title.includes(word));
  });
  if (matches.length === 0) return { found: false, message: `There is no saved recipe called "${query}".` };
  return { found: true, recipes: matches.map(shortRecipe) };
}

function sameName(a, b) {
  return normalize(a) === normalize(b);
}

function sameUnit(a, b) {
  return normalize(a) === normalize(b);
}

// Works out what cooking a recipe uses. Amounts never go below zero.
export function planCooking(data, recipeId, servings) {
  const recipe = data.recipes.find((entry) => entry.id === recipeId);
  if (!recipe) return { ok: false, message: 'That recipe was not found. Use find_recipe first.' };
  const count = Number(servings);
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    return { ok: false, message: 'Ask the user how many servings they cooked, from 1 to 100.' };
  }
  const scale = count / recipe.servings;
  const changes = [];
  const warnings = [];
  for (const ingredient of recipe.ingredients) {
    if (ingredient.amount == null) continue;
    const used = round(ingredient.amount * scale);
    const sameNames = data.pantry.filter((item) => sameName(item.name, ingredient.name));
    const item = sameNames.find((entry) => sameUnit(entry.unit, ingredient.unit));
    if (!item) {
      if (sameNames.length) {
        warnings.push(`${ingredient.name}: the recipe uses ${ingredient.unit || 'no unit'} but your pantry has ${sameNames[0].unit || 'no unit'}, so I left it alone.`);
      } else {
        warnings.push(`${ingredient.name} isn't on your pantry list.`);
      }
      continue;
    }
    const after = round(Math.max(0, item.amount - used));
    if (used > item.amount) {
      warnings.push(`The recipe needs ${formatNumber(used)}${item.unit ? ` ${item.unit}` : ''} ${item.name} but you had ${formatAmount(item)}, so it goes to 0. You may have run out.`);
    }
    changes.push({ id: item.id, name: item.name, unit: item.unit, before: item.amount, used, after });
  }
  const proposal = {
    type: 'cook',
    summary: `Cooked ${recipe.title} for ${count}`,
    changes,
    warnings,
  };
  return { ok: true, proposal };
}

export function planAdd(data, input) {
  const errors = validatePantryItem(input);
  if (errors.length) return { ok: false, message: errors.join(' ') };
  const item = { name: String(input.name).trim(), amount: parseAmount(input.amount), unit: String(input.unit ?? '').trim() };
  return {
    ok: true,
    proposal: { type: 'add', summary: `Add ${formatAmount(item)} ${item.name}`, item, warnings: [] },
  };
}

// Lines shown on the approval screen.
export function describeProposal(proposal) {
  const lines = [];
  if (proposal.type === 'cook') {
    for (const change of proposal.changes) {
      const unit = change.unit ? ` ${change.unit}` : '';
      lines.push(`${change.name}: ${formatNumber(change.before)}${unit} to ${formatNumber(change.after)}${unit}`);
    }
    if (proposal.changes.length === 0) lines.push('Nothing on your pantry list matches this recipe.');
  } else if (proposal.type === 'add') {
    lines.push(`${proposal.item.name}: add ${formatAmount(proposal.item)}`);
  }
  return [...lines, ...proposal.warnings];
}

// Runs only after Approve. Uses today's amounts, in case you edited the pantry meanwhile.
export function applyProposal(data, proposal) {
  if (proposal.type === 'add') {
    const result = addPantryItem(data, proposal.item);
    return result.ok ? result.data : data;
  }
  if (proposal.type === 'cook') {
    const usedById = new Map(proposal.changes.map((change) => [change.id, change.used]));
    const pantry = data.pantry.map((item) =>
      usedById.has(item.id) ? { ...item, amount: round(Math.max(0, item.amount - usedById.get(item.id))) } : item);
    return { ...data, pantry };
  }
  return data;
}

// Runs one tool for Gemini. Returns what Gemini is told and any proposal for the approval screen.
export async function runTool(name, args, data, helpers = {}) {
  const input = args ?? {};
  if (name === 'find_recipe') return { response: findRecipe(data, input.query) };
  if (name === 'cook_recipe' || name === 'add_to_pantry') {
    const result = name === 'cook_recipe' ? planCooking(data, input.recipe_id, input.servings) : planAdd(data, input);
    if (!result.ok) return { response: { ok: false, message: result.message } };
    return {
      response: {
        ok: true,
        message: 'This is shown to the user as a proposal. Nothing has changed yet. Tell the user to check it and press Approve.',
        lines: describeProposal(result.proposal),
      },
      proposal: result.proposal,
    };
  }
  if (name === 'lookup_food' && helpers.lookupFood) return { response: await helpers.lookupFood(input.name) };
  return { response: { ok: false, message: `There is no tool called ${name}.` } };
}
