// Shared rules for every list in the app (recipes, pantry, shopping):
// - no empty names, no names of only spaces
// - no two entries with the same name, ignoring upper and lower case
// - every delete asks first
// Each list is saved as JSON under its own storage key.

const normalize = (value) => String(value ?? '').trim().toLowerCase();

export function createCollection({ storage, key, field, fields, messages }) {
  const load = () => {
    try {
      const parsed = JSON.parse(storage.getItem(key) ?? '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  let items = load();
  const save = () => storage.setItem(key, JSON.stringify(items));

  // Keep only known fields, as trimmed strings.
  const clean = (input) => {
    const out = {};
    for (const f of fields) {
      if (input[f] !== undefined && input[f] !== null) out[f] = String(input[f]).trim();
    }
    return out;
  };

  const findByName = (name, exceptId) =>
    items.find((i) => i.id !== exceptId && normalize(i[field]) === normalize(name));

  const fail = (error, extra = {}) => ({ ok: false, error, ...extra });

  return {
    list: () => items.map((i) => ({ ...i })),

    get: (id) => {
      const item = items.find((i) => i.id === id);
      return item ? { ...item } : undefined;
    },

    add(input = {}) {
      const data = clean(input);
      if (!data[field]) return fail(messages.empty);
      const existing = findByName(data[field]);
      if (existing) return fail(messages.duplicate, { existing: { ...existing } });
      const item = { id: crypto.randomUUID(), ...data };
      items.push(item);
      save();
      return { ok: true, item: { ...item } };
    },

    update(id, patch = {}) {
      const index = items.findIndex((i) => i.id === id);
      if (index === -1) return fail(messages.notFound ?? 'Not found.');
      const next = { ...items[index], ...clean(patch), id };
      if (!next[field]) return fail(messages.empty);
      if (findByName(next[field], id)) return fail(messages.duplicate);
      items[index] = next;
      save();
      return { ok: true, item: { ...next } };
    },

    remove(id, confirm) {
      const item = items.find((i) => i.id === id);
      if (!item) return fail(messages.notFound ?? 'Not found.');
      if (!confirm(`Delete ${item[field]}?`)) return fail('Cancelled.', { cancelled: true });
      items = items.filter((i) => i.id !== id);
      save();
      return { ok: true };
    },
  };
}
