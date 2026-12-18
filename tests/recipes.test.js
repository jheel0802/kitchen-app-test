// Tests for must-haves 1 and 2 in requirements.md: add, edit and delete a recipe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyData, addRecipe, updateRecipe, deleteRecipe, parseIngredients, parseIngredientLine, formatIngredient,
} from '../src/recipes.js';

function ids() {
  let n = 0;
  return () => `r${++n}`;
}

const pesto = {
  title: 'Pesto pasta',
  servings: '2',
  ingredients: parseIngredients('200 g pasta\n2 tbsp pesto'),
  steps: 'Boil the pasta. Stir in the pesto.',
};

test('a recipe with a title, servings and ingredients is saved', () => {
  const result = addRecipe(emptyData(), pesto, ids());
  assert.equal(result.ok, true);
  assert.deepEqual(result.data.recipes, [{
    id: 'r1',
    title: 'Pesto pasta',
    servings: 2,
    ingredients: [
      { name: 'pasta', amount: 200, unit: 'g' },
      { name: 'pesto', amount: 2, unit: 'tbsp' },
    ],
    steps: 'Boil the pasta. Stir in the pesto.',
  }]);
});

test('a recipe with no title is not saved', () => {
  const data = emptyData();
  const result = addRecipe(data, { ...pesto, title: '   ' }, ids());
  assert.equal(result.ok, false);
  assert.ok(result.errors.includes('Add a title.'));
  assert.equal(result.data, data);
});

test('servings must be a whole number from 1 to 100', () => {
  for (const servings of ['0', '2.5', 'abc', '', '101', '-1']) {
    const result = addRecipe(emptyData(), { ...pesto, servings }, ids());
    assert.equal(result.ok, false, `servings "${servings}" should be refused`);
    assert.ok(result.errors.includes('Servings must be a whole number from 1 to 100.'));
  }
});

test('editing a recipe changes it and keeps its id', () => {
  const added = addRecipe(emptyData(), pesto, ids());
  const edited = updateRecipe(added.data, 'r1', { ...pesto, servings: '4' });
  assert.equal(edited.ok, true);
  assert.equal(edited.data.recipes[0].id, 'r1');
  assert.equal(edited.data.recipes[0].servings, 4);
});

test('editing with a blank title is refused and the recipe stays as it was', () => {
  const added = addRecipe(emptyData(), pesto, ids());
  const edited = updateRecipe(added.data, 'r1', { ...pesto, title: '' });
  assert.equal(edited.ok, false);
  assert.equal(edited.data.recipes[0].title, 'Pesto pasta');
});

test('deleting a recipe removes only that recipe', () => {
  const makeId = ids();
  const one = addRecipe(emptyData(), pesto, makeId);
  const two = addRecipe(one.data, { ...pesto, title: 'Tomato soup' }, makeId);
  const after = deleteRecipe(two.data, 'r1');
  assert.deepEqual(after.recipes.map((recipe) => recipe.title), ['Tomato soup']);
});

test('ingredient lines are read as amount, unit and name', () => {
  assert.deepEqual(parseIngredientLine('2 eggs'), { name: 'eggs', amount: 2, unit: '' });
  assert.deepEqual(parseIngredientLine('salt'), { name: 'salt', amount: null, unit: '' });
  assert.deepEqual(parseIngredientLine('1/2 cup milk'), { name: 'milk', amount: 0.5, unit: 'cup' });
  assert.deepEqual(parseIngredientLine('200g flour'), { name: 'flour', amount: 200, unit: 'g' });
  assert.deepEqual(parseIngredientLine('1 tbsp olive oil'), { name: 'olive oil', amount: 1, unit: 'tbsp' });
  assert.equal(parseIngredientLine('   '), null);
});

test('ingredients print back the way they were typed', () => {
  const lines = ['200 g pasta', '2 eggs', 'salt', '1.5 l water'];
  assert.deepEqual(parseIngredients(lines.join('\n')).map(formatIngredient), lines);
});
