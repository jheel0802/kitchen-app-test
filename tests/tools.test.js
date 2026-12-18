// Tests for must-have 7 in requirements.md: what the assistant's tools may do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRecipe, planCooking, planAdd, applyProposal, describeProposal, runTool } from '../src/tools.js';

const data = {
  version: 1,
  recipes: [{
    id: 'r1', title: 'Pesto pasta', servings: 2, steps: '',
    ingredients: [
      { name: 'pasta', amount: 200, unit: 'g' },
      { name: 'pesto', amount: 2, unit: 'tbsp' },
      { name: 'salt', amount: null, unit: '' },
    ],
  }],
  pantry: [
    { id: 'p1', name: 'Pasta', amount: 500, unit: 'g' },
    { id: 'p2', name: 'pesto', amount: 190, unit: 'g' },
    { id: 'p3', name: 'rice', amount: 1, unit: 'kg' },
  ],
};

test('find_recipe finds a recipe by the words of its title', () => {
  const result = findRecipe(data, 'pesto pasta');
  assert.equal(result.found, true);
  assert.deepEqual(result.recipes.map((r) => r.id), ['r1']);
});

test('find_recipe says when there is no such recipe', () => {
  const result = findRecipe(data, 'lasagne');
  assert.equal(result.found, false);
  assert.match(result.message, /no saved recipe called "lasagne"/);
});

test('cooking for 2 proposes taking out what the recipe uses', () => {
  const { ok, proposal } = planCooking(data, 'r1', 2);
  assert.equal(ok, true);
  assert.deepEqual(proposal.changes, [{ id: 'p1', name: 'Pasta', unit: 'g', before: 500, used: 200, after: 300 }]);
});

test('cooking for 4 doubles the amounts', () => {
  const { proposal } = planCooking(data, 'r1', 4);
  assert.equal(proposal.changes[0].used, 400);
  assert.equal(proposal.changes[0].after, 100);
});

test('a different unit is left alone, with a note', () => {
  const { proposal } = planCooking(data, 'r1', 2);
  assert.equal(proposal.changes.some((c) => c.id === 'p2'), false);
  assert.ok(proposal.warnings.some((w) => w.startsWith('pesto: the recipe uses tbsp')));
});

test('an amount never goes below zero, and you are told you may have run out', () => {
  const low = { ...data, pantry: [{ id: 'p1', name: 'pasta', amount: 100, unit: 'g' }] };
  const { proposal } = planCooking(low, 'r1', 4);
  assert.equal(proposal.changes[0].after, 0);
  assert.ok(proposal.warnings.some((w) => w.includes('You may have run out')));
  assert.equal(applyProposal(low, proposal).pantry[0].amount, 0);
});

test('missing or wrong servings means asking, not guessing', () => {
  for (const servings of [undefined, 0, 2.5, 101]) {
    const result = planCooking(data, 'r1', servings);
    assert.equal(result.ok, false);
    assert.match(result.message, /how many servings/);
  }
});

test('a proposal changes nothing until it is applied', async () => {
  const before = structuredClone(data);
  const result = await runTool('cook_recipe', { recipe_id: 'r1', servings: 2 }, data);
  assert.ok(result.proposal);
  assert.deepEqual(data, before);
  assert.match(result.response.message, /Nothing has changed yet/);
});

test('approving uses the amounts as they are now', () => {
  const { proposal } = planCooking(data, 'r1', 2);
  const edited = { ...data, pantry: data.pantry.map((p) => (p.id === 'p1' ? { ...p, amount: 1000 } : p)) };
  assert.equal(applyProposal(edited, proposal).pantry[0].amount, 800);
});

test('adding to the pantry checks the amount and merges with what you have', () => {
  assert.equal(planAdd(data, { name: 'pasta', amount: -5, unit: 'g' }).ok, false);
  const { proposal } = planAdd(data, { name: 'pasta', amount: 250, unit: 'g' });
  assert.deepEqual(describeProposal(proposal), ['pasta: add 250 g']);
  assert.equal(applyProposal(data, proposal).pantry[0].amount, 750);
});

test('an unknown tool is refused', async () => {
  const result = await runTool('delete_everything', {}, data);
  assert.equal(result.response.ok, false);
  assert.equal(result.proposal, undefined);
});
