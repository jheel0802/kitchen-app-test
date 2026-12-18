// block-secrets: stops Claude from writing a key or password into any file.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
const tool = input.tool_input ?? {};
const text = [tool.content, tool.new_string, ...(tool.edits ?? []).map((edit) => edit.new_string)]
  .filter(Boolean)
  .join('\n');

const patterns = [
  ['a Google API key', /AIza[0-9A-Za-z_-]{35}/],
  ['an OpenAI or Anthropic key', /\bsk-[A-Za-z0-9_-]{20,}/],
  ['a GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}/],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['a password or key', /\b(password|passwd|secret|api[_-]?key)\s*[:=]\s*["'][^"'\s]{8,}["']/i],
];

const name = path.basename(tool.file_path ?? '');
if (/^\.env(\..*)?$/.test(name)) {
  console.error('Blocked by block-secrets: .env files hold secrets and are not written in this project.');
  process.exit(2);
}

for (const [label, pattern] of patterns) {
  if (pattern.test(text)) {
    console.error(
      `Blocked by block-secrets: this looks like ${label}. `
      + "Keys go in the app's Settings screen, never in a file or on GitHub.",
    );
    process.exit(2);
  }
}
