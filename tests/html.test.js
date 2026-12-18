// Tests that typed text is shown as text, never run as part of the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml } from '../src/html.js';

test('HTML typed into a title shows as plain characters', () => {
  assert.equal(escapeHtml('<b>Pasta</b>'), '&lt;b&gt;Pasta&lt;/b&gt;');
  assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
});

test('quotes and ampersands are made safe too', () => {
  assert.equal(escapeHtml(`Mac & "cheese" it's`), 'Mac &amp; &quot;cheese&quot; it&#39;s');
});

test('ordinary text and numbers come back unchanged', () => {
  assert.equal(escapeHtml('Pesto pasta'), 'Pesto pasta');
  assert.equal(escapeHtml(4), '4');
  assert.equal(escapeHtml(undefined), '');
});
