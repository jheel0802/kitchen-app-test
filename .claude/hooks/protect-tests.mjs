// protect-tests: stops Claude from changing a test to make code pass.
// New test files are allowed, so a bug fix can start with a new failing test.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8'));
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const file = path.resolve(projectDir, input.tool_input?.file_path ?? '');
const relative = path.relative(projectDir, file).split(path.sep).join('/');
const isTest = relative.startsWith('tests/') || /\.test\.[cm]?js$/.test(relative);
const isNewFile = input.tool_name === 'Write' && !existsSync(file);

if (isTest && !isNewFile) {
  console.error(
    `Blocked by protect-tests: ${relative} is a test, and tests come from requirements.md. `
    + 'Change the code, not the test. To test something new, add a new test file. '
    + 'If this test itself is wrong, tell the user and let them change it.',
  );
  process.exit(2);
}
