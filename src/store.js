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
    // Servings is optional, but when given it is a number above 0, like "4" or "1.5".
    validate: ({ servings }) => (servings && !(/^\d+(?:[.,]\d+)?$/.test(servings) && Number(servings.replace(',', '.')) > 0)
      ? 'Servings must be a number above 0.' : null),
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

  // Backup: one file with every list. Import replaces all data, but only after
  // the whole file has been checked and the user has confirmed.
  const BACKUP_APP = 'kitchen';
  const BACKUP_VERSION = 1;
  const lists = { recipes, pantry, shopping };

  function exportData() {
    return JSON.stringify({
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      recipes: recipes.list(),
      pantry: pantry.list(),
      shopping: shopping.list(),
    }, null, 2);
  }

  function importData(text, confirm) {
    const invalid = (detail) => ({
      ok: false,
      error: `This file isn't a valid Kitchen backup${detail ? ` (${detail.replace(/\.$/, '')})` : ''}. Nothing was changed.`,
    });

    let data;
    try {
      data = JSON.parse(String(text ?? ''));
    } catch {
      return invalid();
    }
    if (!data || typeof data !== 'object' || data.app !== BACKUP_APP) return invalid();
    if (data.version !== BACKUP_VERSION) return invalid('unsupported version');

    const checked = {};
    for (const [name, collection] of Object.entries(lists)) {
      const result = collection.check(data[name]);
      if (!result.ok) return invalid(`${name}: ${result.error}`);
      checked[name] = result.items;
    }

    if (!confirm('This will replace all your data. Continue?')) {
      return { ok: false, error: 'Cancelled.', cancelled: true };
    }
    for (const [name, collection] of Object.entries(lists)) collection.replaceAll(checked[name]);
    return { ok: true };
  }

  // Share: the shopping list as plain text, for a .txt download or the clipboard.
  // Read only; the list is never changed.
  function shoppingText(now = new Date()) {
    const items = shopping.list();
    if (!items.length) return { ok: false, error: 'The shopping list is empty.' };
    const lines = items.map((i) => `- ${i.name}${i.quantity ? `, ${i.quantity}` : ''}`);
    const pad = (n) => String(n).padStart(2, '0');
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    return { ok: true, text: `Shopping list\n${lines.join('\n')}\n`, fileName: `shopping-list-${date}.txt` };
  }

  return { recipes, pantry, shopping, moveToPantry, search, exportData, importData, shoppingText };
}
