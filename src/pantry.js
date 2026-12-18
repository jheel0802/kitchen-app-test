// Pantry list: plain functions that take the app's data and return new data.
import { newId, formatNumber } from './recipes.js';

export function round(value) {
  return Math.round(value * 100) / 100;
}

// Accepts 500, "500", "1.5" and "1,5". Anything else is not a number.
export function parseAmount(value) {
  if (typeof value === 'number') return value;
  const text = String(value ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(text)) return NaN;
  return Number(text);
}

function key(text) {
  return String(text ?? '').trim().toLowerCase();
}

export function sameItem(a, b) {
  return key(a.name) === key(b.name) && key(a.unit) === key(b.unit);
}

export function validatePantryItem(input) {
  const errors = [];
  if (!String(input.name ?? '').trim()) errors.push('Add the item name.');
  const amount = parseAmount(input.amount);
  if (!Number.isFinite(amount) || amount < 0) errors.push('Amount must be a number, 0 or more.');
  return errors;
}

function cleanItem(input) {
  return {
    name: String(input.name).trim(),
    amount: parseAmount(input.amount),
    unit: String(input.unit ?? '').trim(),
  };
}

export function addPantryItem(data, input, makeId = newId) {
  const errors = validatePantryItem(input);
  if (errors.length) return { ok: false, errors, data };
  const item = cleanItem(input);
  const existing = data.pantry.find((entry) => sameItem(entry, item));
  if (existing) {
    const pantry = data.pantry.map((entry) =>
      entry.id === existing.id ? { ...entry, amount: round(entry.amount + item.amount) } : entry);
    return { ok: true, id: existing.id, merged: true, data: { ...data, pantry } };
  }
  const id = makeId();
  return { ok: true, id, data: { ...data, pantry: [...data.pantry, { id, ...item }] } };
}

export function updatePantryItem(data, id, input) {
  if (!data.pantry.some((entry) => entry.id === id)) {
    return { ok: false, errors: ['That item no longer exists.'], data };
  }
  const errors = validatePantryItem(input);
  if (errors.length) return { ok: false, errors, data };
  const pantry = data.pantry.map((entry) => (entry.id === id ? { id, ...cleanItem(input) } : entry));
  return { ok: true, id, data: { ...data, pantry } };
}

export function removePantryItem(data, id) {
  return { ...data, pantry: data.pantry.filter((entry) => entry.id !== id) };
}

export function formatAmount(item) {
  return `${formatNumber(item.amount)}${item.unit ? ` ${item.unit}` : ''}`;
}
