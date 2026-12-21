// A workflow is a gate nobody runs locally, so the only thing a suite can hold here is that the file
// still says what it was written to say: the suite on two platforms, and an issue when `main` goes
// red. Parsing YAML would need a dependency this repository does not allow, so this reads the text and
// asserts the lines that matter - a workflow quietly edited into something else is a gate nobody has
// seen fail, twice over.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const WORKFLOW = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');

test('the suite runs on a push to main and on every pull request', () => {
  assert.match(WORKFLOW, /^on:\s*$/m, 'the workflow has no `on:` block');
  assert.match(WORKFLOW, /branches:\s*\[main\]/, 'nothing says a push to main is a trigger');
  assert.match(WORKFLOW, /pull_request:/, 'a pull request does not run the suite');
});

test('it runs the suite on two platforms and two node versions', () => {
  for (const platform of ['ubuntu-latest', 'windows-latest']) {
    assert.ok(WORKFLOW.includes(platform), `the matrix does not name ${platform}`);
  }
  for (const version of ["'22'", "'24'"]) {
    assert.ok(WORKFLOW.includes(version), `the matrix does not name node ${version}`);
  }
  assert.match(WORKFLOW, /npm ci/, 'the job never installs from the lockfile');
  assert.match(WORKFLOW, /npm test/, 'the job never runs the suite');
});

test('a red main files one issue naming the run, and comments instead of filing a second', () => {
  assert.match(WORKFLOW, /if: failure\(\) && github\.ref == 'refs\/heads\/main'/, 'no job is gated on a red main');
  assert.match(WORKFLOW, /issues: write/, 'the job may not open an issue without the permission');
  assert.match(WORKFLOW, /gh issue create/, 'nothing files the issue');
  assert.match(WORKFLOW, /github\.server_url.*actions\/runs/, 'the body does not name the run it is about');
  assert.match(WORKFLOW, /gh issue comment/, 'a second red run must comment rather than open a second number');
});
