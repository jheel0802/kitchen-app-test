// requirements.md Bug 3, Assistant chat: a long word or link in a message must
// wrap instead of widening the page. Checked in the stylesheet (no browser here).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = (await readFile(new URL('../styles.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');

test('✗ bug 3: a chat message may shrink below its longest word, so it wraps', () => {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => selectors.split(',').map((s) => s.trim()).includes('.chat'))
    .map(([, , body]) => body).join(';');
  assert.match(rules, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});
