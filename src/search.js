// Search: one box that finds recipes (by title or ingredient) and pantry items.

export function normalize(text) {
  // "Crème" and "creme" match: accents are removed before comparing.
  return String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function searchAll(data, query) {
  const q = normalize(query);
  if (!q) return { recipes: data.recipes, pantry: data.pantry };
  return {
    recipes: data.recipes.filter((recipe) =>
      normalize(recipe.title).includes(q)
      || recipe.ingredients.some((ingredient) => normalize(ingredient.name).includes(q))),
    pantry: data.pantry.filter((item) => normalize(item.name).includes(q)),
  };
}
