// Settings: the Gemini key is kept in this browser only.
// It is stored apart from the app's data, so it is never in a backup file.

export const KEY_NAME = 'kitchen-app-gemini-key';

export function getKey(storage = globalThis.localStorage) {
  return storage?.getItem(KEY_NAME) ?? '';
}

export function setKey(value, storage = globalThis.localStorage) {
  const key = String(value ?? '').trim();
  if (!key) return { ok: false, error: 'Paste a key first.' };
  storage.setItem(KEY_NAME, key);
  return { ok: true };
}

export function clearKey(storage = globalThis.localStorage) {
  storage?.removeItem(KEY_NAME);
}

export function describeKey(key) {
  return key ? `Key saved (ends in ${key.slice(-4)}).` : 'No key saved.';
}
