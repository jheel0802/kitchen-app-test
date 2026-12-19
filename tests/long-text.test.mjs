// requirements.md Bug 3: long words must wrap to fit a phone screen, and every
// list row's buttons stay on screen. Checked in the stylesheet, since these
// tests run without a browser; the layout itself was checked in Playwright.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = (await readFile(new URL('../styles.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');

// The declarations of every rule whose selector list includes `selector`.
function declarations(selector) {
  const out = [];
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectors.split(',').map((s) => s.trim()).includes(selector)) out.push(body);
  }
  return out.join(';');
}

test('✗ bug 3: long words break onto the next line anywhere in the app', () => {
  assert.match(declarations('body'), /overflow-wrap:\s*(break-word|anywhere)/);
});

test('✗ bug 3: a list row\'s text may shrink below its longest word, so it wraps', () => {
  assert.match(declarations('.list li > :first-child'), /min-width:\s*0/);
});

test('✗ bug 3: a list row\'s buttons never shrink, so they stay on screen', () => {
  assert.match(declarations('.list li > .actions'), /flex:\s*none|flex-shrink:\s*0/);
});
