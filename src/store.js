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

  return { recipes, pantry, shopping };
}
