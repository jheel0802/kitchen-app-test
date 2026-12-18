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

  return { recipes };
}
