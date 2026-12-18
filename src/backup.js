// Backup: turn the app's data into a file and back again.
import { emptyData } from './recipes.js';

const FRIENDLY_ERROR = "This file isn't a kitchen backup, or it's damaged. Nothing was changed.";

export function exportData(data, now = new Date()) {
  return JSON.stringify({
    app: 'kitchen',
    version: 1,
    exportedAt: now.toISOString(),
    recipes: data.recipes,
    pantry: data.pantry,
  }, null, 2);
}

function findProblem(parsed) {
  if (!parsed || typeof parsed !== 'object') return 'the file is not an object';
  if (!Array.isArray(parsed.recipes) || !Array.isArray(parsed.pantry)) return 'recipes or pantry is missing';
  for (const recipe of parsed.recipes) {
    if (!recipe || typeof recipe.id !== 'string' || typeof recipe.title !== 'string' || !recipe.title.trim()
      || !Number.isInteger(recipe.servings) || !Array.isArray(recipe.ingredients)) {
      return `bad recipe ${JSON.stringify(recipe)}`;
    }
  }
  for (const item of parsed.pantry) {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string'
      || typeof item.amount !== 'number' || !(item.amount >= 0)) {
      return `bad pantry item ${JSON.stringify(item)}`;
    }
  }
  return null;
}

// Keeps only the fields the app knows about.
function cleanRecipe(recipe) {
  return {
    id: recipe.id,
    title: recipe.title.trim(),
    servings: recipe.servings,
    ingredients: recipe.ingredients
      .filter((ingredient) => ingredient && typeof ingredient.name === 'string')
      .map((ingredient) => ({
        name: ingredient.name,
        amount: typeof ingredient.amount === 'number' ? ingredient.amount : null,
        unit: typeof ingredient.unit === 'string' ? ingredient.unit : '',
      })),
    steps: typeof recipe.steps === 'string' ? recipe.steps : '',
  };
}

function cleanItem(item) {
  return { id: item.id, name: item.name, amount: item.amount, unit: typeof item.unit === 'string' ? item.unit : '' };
}

export function importData(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: FRIENDLY_ERROR };
  }
  const problem = findProblem(parsed);
  if (problem) return { ok: false, error: FRIENDLY_ERROR };
  return {
    ok: true,
    data: { ...emptyData(), recipes: parsed.recipes.map(cleanRecipe), pantry: parsed.pantry.map(cleanItem) },
  };
}
