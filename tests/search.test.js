// Tests for must-have 4 in requirements.md: search.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchAll } from '../src/search.js';

const data = {
  version: 1,
  recipes: [
    { id: 'r1', title: 'Pesto pasta', servings: 2, ingredients: [{ name: 'basil', amount: 1, unit: 'cup' }], steps: '' },
    { id: 'r2', title: 'Tomato soup', servings: 4, ingredients: [{ name: 'tomatoes', amount: 6, unit: '' }], steps: '' },
  ],
  pantry: [
    { id: 'p1', name: 'pasta', amount: 500, unit: 'g' },
    { id: 'p2', name: 'rice', amount: 1, unit: 'kg' },
  ],
};

test('typing part of a title finds the recipe, whatever the capitals', () => {
  assert.deepEqual(searchAll(data, 'pes').recipes.map((r) => r.title), ['Pesto pasta']);
  assert.deepEqual(searchAll(data, 'PES').recipes.map((r) => r.title), ['Pesto pasta']);
});

test('recipes are also found by an ingredient', () => {
  assert.deepEqual(searchAll(data, 'basil').recipes.map((r) => r.title), ['Pesto pasta']);
});

test('pantry items are found', () => {
  assert.deepEqual(searchAll(data, 'ric').pantry.map((p) => p.name), ['rice']);
});

test('accents do not matter: "creme" finds Crème brûlée', () => {
  const withAccents = { ...data, recipes: [...data.recipes, { id: 'r3', title: 'Crème brûlée', servings: 4, ingredients: [], steps: '' }] };
  assert.deepEqual(searchAll(withAccents, 'creme brulee').recipes.map((r) => r.title), ['Crème brûlée']);
  assert.deepEqual(searchAll(withAccents, 'Crème').recipes.map((r) => r.title), ['Crème brûlée']);
});

test('a search with no match finds nothing', () => {
  const result = searchAll(data, 'lasagne');
  assert.deepEqual(result, { recipes: [], pantry: [] });
});

test('an empty search shows everything', () => {
  const result = searchAll(data, '  ');
  assert.equal(result.recipes.length, 2);
  assert.equal(result.pantry.length, 2);
});
