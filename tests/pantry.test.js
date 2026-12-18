// Tests for must-have 3 in requirements.md: the pantry list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyData } from '../src/recipes.js';
import { addPantryItem, updatePantryItem, removePantryItem, formatAmount } from '../src/pantry.js';

function ids() {
  let n = 0;
  return () => `p${++n}`;
}

test('an item with a name, amount and unit is added', () => {
  const result = addPantryItem(emptyData(), { name: 'pasta', amount: '500', unit: 'g' }, ids());
  assert.equal(result.ok, true);
  assert.deepEqual(result.data.pantry, [{ id: 'p1', name: 'pasta', amount: 500, unit: 'g' }]);
  assert.equal(formatAmount(result.data.pantry[0]), '500 g');
});

test('an amount that is not a number, or is below 0, is refused', () => {
  for (const amount of ['abc', '-5', '', '12abc']) {
    const data = emptyData();
    const result = addPantryItem(data, { name: 'pasta', amount, unit: 'g' }, ids());
    assert.equal(result.ok, false, `amount "${amount}" should be refused`);
    assert.ok(result.errors.includes('Amount must be a number, 0 or more.'));
    assert.equal(result.data, data);
  }
});

test('an item needs a name', () => {
  const result = addPantryItem(emptyData(), { name: ' ', amount: '1', unit: '' }, ids());
  assert.equal(result.ok, false);
  assert.ok(result.errors.includes('Add the item name.'));
});

test('a decimal amount with a comma is understood', () => {
  const result = addPantryItem(emptyData(), { name: 'milk', amount: '1,5', unit: 'l' }, ids());
  assert.equal(result.data.pantry[0].amount, 1.5);
});

test('adding the same item and unit again adds to the amount', () => {
  const makeId = ids();
  const first = addPantryItem(emptyData(), { name: 'pasta', amount: '500', unit: 'g' }, makeId);
  const second = addPantryItem(first.data, { name: 'Pasta', amount: '250', unit: 'g' }, makeId);
  assert.equal(second.data.pantry.length, 1);
  assert.equal(second.data.pantry[0].amount, 750);
});

test('editing and removing an item', () => {
  const added = addPantryItem(emptyData(), { name: 'rice', amount: '1', unit: 'kg' }, ids());
  const edited = updatePantryItem(added.data, 'p1', { name: 'rice', amount: '2', unit: 'kg' });
  assert.equal(edited.data.pantry[0].amount, 2);
  assert.deepEqual(removePantryItem(edited.data, 'p1').pantry, []);
});
