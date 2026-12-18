// run-tests: runs every test after each change and tells Claude if any fail.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const input = JSON.parse(readFileSync(0, 'utf8'));
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const result = spawnSync(process.execPath, ['--test'], { cwd: projectDir, encoding: 'utf8' });

if (result.status !== 0) {
  const output = `${result.stdout}\n${result.stderr}`.trim().split('\n').slice(-40).join('\n');
  console.error(`run-tests: some tests fail after this change.\n${output}`);
  process.exit(2);
}
