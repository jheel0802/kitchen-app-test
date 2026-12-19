// Shared rules for every list in the app (recipes, pantry, shopping):
// - no empty names, no names of only spaces
// - no two entries with the same name, ignoring upper and lower case
// - every delete asks first
// Each list is saved as JSON under its own storage key.

// Two names are the same if they match ignoring spaces at the ends and upper and lower case.
export const normalize = (value) => String(value ?? '').trim().toLowerCase();

// validate (optional): (cleaned entry) => an error message, or nothing if it is fine.
export function createCollection({ storage, key, field, fields, messages, validate = () => null }) {
  const load = () => {
    try {
      const parsed = JSON.parse(storage.getItem(key) ?? '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  // Read again before every use, so a change saved by another tab is never
  // overwritten by this tab's older copy (requirements.md Bug 1).
  let items = load();
  const fresh = () => { items = load(); };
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
    list: () => { fresh(); return items.map((i) => ({ ...i })); },

    get: (id) => {
      fresh();
      const item = items.find((i) => i.id === id);
      return item ? { ...item } : undefined;
    },

    // Finds an entry by name with the same rule as the duplicate check (ignoring case).
    find: (name) => {
      fresh();
      const item = findByName(name);
      return item ? { ...item } : undefined;
    },

    add(input = {}) {
      fresh();
      const data = clean(input);
      if (!data[field]) return fail(messages.empty);
      const invalid = validate(data);
      if (invalid) return fail(invalid);
      const existing = findByName(data[field]);
      if (existing) return fail(messages.duplicate, { existing: { ...existing } });
      const item = { id: crypto.randomUUID(), ...data };
      items.push(item);
      save();
      return { ok: true, item: { ...item } };
    },

    update(id, patch = {}) {
      fresh();
      const index = items.findIndex((i) => i.id === id);
      if (index === -1) return fail(messages.notFound ?? 'Not found.');
      const next = { ...items[index], ...clean(patch), id };
      if (!next[field]) return fail(messages.empty);
      const invalid = validate(next);
      if (invalid) return fail(invalid);
      if (findByName(next[field], id)) return fail(messages.duplicate);
      items[index] = next;
      save();
      return { ok: true, item: { ...next } };
    },

    // Checks a whole list (e.g. from a backup) against the same rules, without saving.
    // Returns { ok: true, items } with cleaned copies, or { ok: false, error }.
    check(entries) {
      if (!Array.isArray(entries)) return fail('The list is missing.');
      const out = [];
      const ids = new Set();
      const names = new Set();
      for (const entry of entries) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return fail('An entry is not valid.');
        if (typeof entry.id !== 'string' || !entry.id || ids.has(entry.id)) return fail('An entry has a missing or repeated id.');
        for (const f of fields) {
          if (entry[f] !== undefined && entry[f] !== null && typeof entry[f] !== 'string') return fail('An entry is not valid.');
        }
        const data = clean(entry);
        if (!data[field]) return fail(messages.empty);
        const name = normalize(data[field]);
        if (names.has(name)) return fail(messages.duplicate);
        ids.add(entry.id);
        names.add(name);
        out.push({ id: entry.id, ...data });
      }
      return { ok: true, items: out };
    },

    // Replaces the whole list. Only call with the items from a passing check().
    replaceAll(checked) {
      items = checked.map((i) => ({ ...i }));
      save();
    },

    remove(id, confirm) {
      fresh();
      const item = items.find((i) => i.id === id);
      if (!item) return fail(messages.notFound ?? 'Not found.');
      if (!confirm(`Delete ${item[field]}?`)) return fail('Cancelled.', { cancelled: true });
      items = items.filter((i) => i.id !== id);
      save();
      return { ok: true };
    },
  };
}
