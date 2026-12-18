// The app's data, kept in the browser's storage only.
import { createCollection } from './collection.js';

export function createStore(storage) {
  const recipes = createCollection({
    storage,
    key: 'kitchen.recipes',
    field: 'title',
    fields: ['title', 'ingredients', 'steps', 'servings', 'notes'],
    messages: {
      empty: 'A title is needed.',
      duplicate: 'A recipe with that title already exists.',
      notFound: 'That recipe no longer exists.',
    },
  });

  // Pantry and shopping are both name + quantity lists with the same rules.
  const itemList = (key) => createCollection({
    storage,
    key,
    field: 'name',
    fields: ['name', 'quantity'],
    messages: {
      empty: 'A name is needed.',
      duplicate: 'An item with that name already exists.',
      notFound: 'That item no longer exists.',
    },
  });

  const pantry = itemList('kitchen.pantry');
  const shopping = itemList('kitchen.shopping');

  // Bought: move a shopping item into the pantry. If the pantry already has
  // that name, ask before changing its quantity; cancelling changes nothing.
  function moveToPantry(id, confirm) {
    const item = shopping.get(id);
    if (!item) return { ok: false, error: 'That item no longer exists.' };

    const added = pantry.add({ name: item.name, quantity: item.quantity });
    if (!added.ok) {
      if (!added.existing) return added;
      const { existing } = added;
      if (item.quantity && item.quantity !== existing.quantity) {
        const current = existing.quantity ? ` (${existing.quantity})` : '';
        const ask = `${existing.name} is already in the pantry${current}. Change its quantity to ${item.quantity}?`;
        if (!confirm(ask)) return { ok: false, error: 'Cancelled.', cancelled: true };
        const updated = pantry.update(existing.id, { quantity: item.quantity });
        if (!updated.ok) return updated;
      }
    }

    // Nothing is lost here (the item now lives in the pantry), so no delete prompt.
    return shopping.remove(id, () => true);
  }

  // Search recipe titles and item names only, ignoring case, matching part of a name.
  // An empty query finds nothing.
  function search(query) {
    const q = String(query ?? '').trim().toLowerCase();
    const find = (collection, field) =>
      q ? collection.list().filter((x) => String(x[field] ?? '').toLowerCase().includes(q)) : [];
    const result = {
      recipes: find(recipes, 'title'),
      pantry: find(pantry, 'name'),
      shopping: find(shopping, 'name'),
    };
    const total = result.recipes.length + result.pantry.length + result.shopping.length;
    return { ...result, message: total ? null : 'No results found' };
  }

  return { recipes, pantry, shopping, moveToPantry, search };
}
