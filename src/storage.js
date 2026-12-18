// Storage: keeps the app's data in this browser (localStorage), on this device only.
import { emptyData } from './recipes.js';

export const STORAGE_KEY = 'kitchen-app-data';

export function loadData(storage = globalThis.localStorage) {
  try {
    const text = storage?.getItem(STORAGE_KEY);
    if (!text) return emptyData();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed.recipes) || !Array.isArray(parsed.pantry)) return emptyData();
    return { ...emptyData(), ...parsed };
  } catch {
    return emptyData();
  }
}

export function saveData(data, storage = globalThis.localStorage) {
  storage?.setItem(STORAGE_KEY, JSON.stringify(data));
}
