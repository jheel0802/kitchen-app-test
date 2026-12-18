// Recipes: plain functions that take the app's data and return new data.
// They never touch the page or storage, so the tests can check them directly.

const UNITS = [
  'g', 'kg', 'mg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'cups', 'oz', 'lb',
  'pinch', 'clove', 'cloves', 'can', 'cans', 'slice', 'slices', 'piece', 'pieces',
];

export function emptyData() {
  return { version: 1, recipes: [], pantry: [] };
}

export function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatNumber(value) {
  return String(Math.round(value * 100) / 100);
}

function parseNumber(text) {
  if (text.includes('/')) {
    const [top, bottom] = text.split('/').map(Number);
    return bottom ? top / bottom : NaN;
  }
  return Number(text.replace(',', '.'));
}

// "200 g pasta" becomes { amount: 200, unit: 'g', name: 'pasta' }.
// "salt" becomes { amount: null, unit: '', name: 'salt' }.
export function parseIngredientLine(line) {
  const text = String(line ?? '').trim();
  if (!text) return null;
  const match = text.match(/^(\d+\/\d+|\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!match || !match[2].trim()) return { name: text, amount: null, unit: '' };
  const amount = parseNumber(match[1]);
  const words = match[2].trim().split(/\s+/);
  if (words.length > 1 && UNITS.includes(words[0].toLowerCase())) {
    return { name: words.slice(1).join(' '), amount, unit: words[0].toLowerCase() };
  }
  return { name: words.join(' '), amount, unit: '' };
}

export function parseIngredients(text) {
  return String(text ?? '').split('\n').map(parseIngredientLine).filter(Boolean);
}

export function formatIngredient(ingredient) {
  if (ingredient.amount == null) return ingredient.name;
  const unit = ingredient.unit ? `${ingredient.unit} ` : '';
  return `${formatNumber(ingredient.amount)} ${unit}${ingredient.name}`;
}

export function validateRecipe(input) {
  const errors = [];
  const title = String(input.title ?? '').trim();
  if (!title) errors.push('Add a title.');
  else if (title.length > 120) errors.push('Keep the title under 120 characters.');
  const servings = String(input.servings ?? '').trim();
  if (!/^\d+$/.test(servings) || Number(servings) < 1 || Number(servings) > 100) {
    errors.push('Servings must be a whole number from 1 to 100.');
  }
  return errors;
}

function cleanIngredient(ingredient) {
  const amount = ingredient.amount == null || ingredient.amount === '' ? null : Number(ingredient.amount);
  return {
    name: String(ingredient.name).trim(),
    amount: Number.isFinite(amount) ? amount : null,
    unit: String(ingredient.unit ?? '').trim(),
  };
}

function cleanRecipe(input) {
  return {
    title: String(input.title).trim(),
    servings: Number(String(input.servings).trim()),
    ingredients: (input.ingredients ?? [])
      .filter((ingredient) => ingredient && String(ingredient.name ?? '').trim())
      .map(cleanIngredient),
    steps: String(input.steps ?? '').trim(),
  };
}

export function addRecipe(data, input, makeId = newId) {
  const errors = validateRecipe(input);
  if (errors.length) return { ok: false, errors, data };
  const recipe = { id: makeId(), ...cleanRecipe(input) };
  return { ok: true, id: recipe.id, data: { ...data, recipes: [...data.recipes, recipe] } };
}

export function updateRecipe(data, id, input) {
  if (!data.recipes.some((recipe) => recipe.id === id)) {
    return { ok: false, errors: ['That recipe no longer exists.'], data };
  }
  const errors = validateRecipe(input);
  if (errors.length) return { ok: false, errors, data };
  const recipes = data.recipes.map((recipe) => (recipe.id === id ? { id, ...cleanRecipe(input) } : recipe));
  return { ok: true, id, data: { ...data, recipes } };
}

export function deleteRecipe(data, id) {
  return { ...data, recipes: data.recipes.filter((recipe) => recipe.id !== id) };
}
