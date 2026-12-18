// Tests for must-have 7 in requirements.md: food lookup with Open Food Facts.
// Open Food Facts is never called here. A pretend answer is used instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookupFood, buildLookupUrl } from '../src/lookup.js';

const nutella = {
  products: [{
    product_name: 'Nutella', brands: 'Ferrero',
    nutriments: { 'sugars_100g': 56.3, 'fat_100g': 30.9, 'energy-kcal_100g': 539, 'proteins_100g': 6.3 },
  }],
};

const answer = (body, status = 200) => async () => ({ ok: status === 200, status, json: async () => body });

test('a found product gives its nutrition per 100 g', async () => {
  const result = await lookupFood('Nutella', answer(nutella));
  assert.equal(result.found, true);
  assert.equal(result.name, 'Nutella');
  assert.equal(result.per100g.sugars_g, 56.3);
  assert.equal(result.source, 'Open Food Facts, per 100 g');
});

test('only the food name is sent', () => {
  const url = new URL(buildLookupUrl('Nutella'));
  assert.equal(url.hostname, 'world.openfoodfacts.org');
  assert.equal(url.searchParams.get('search_terms'), 'Nutella');
});

test('an unknown food says so', async () => {
  const result = await lookupFood('zzzz', answer({ products: [] }));
  assert.equal(result.found, false);
  assert.match(result.message, /no product called "zzzz"/);
});

test('no internet gives a plain message', async () => {
  const result = await lookupFood('Nutella', async () => { throw new TypeError('Failed to fetch'); });
  assert.equal(result.found, false);
  assert.equal(result.message, "Couldn't reach Open Food Facts. Check your internet.");
});
