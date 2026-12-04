// The plan promises one dependency, pinned exactly, with nothing behind it (`docs/plan.md:322-324`).
// This file is that promise as a check: one key, an exact version, a lockfile that agrees with it,
// and a module that imports. A second dependency is a decision recorded in the plan, not an install,
// so the first test failing is the sentence the rule in `.clinerules/00-core.md` section 2 asks for.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));

test('exactly one runtime dependency, and it is marked', () => {
  const names = Object.keys(pkg.dependencies ?? {});
  assert.deepEqual(names, ['marked'], `package.json carries ${names.join(', ')}; the plan allows one`);
});

test('the version is exact, so a clone installs the same bytes', () => {
  const version = pkg.dependencies.marked;
  assert.match(version, /^\d+\.\d+\.\d+$/, `marked is ${version}; a range is a version nobody pinned`);
});

test('the lockfile agrees, and marked brings nothing with it', () => {
  const entry = lock.packages['node_modules/marked'];
  assert.ok(entry, 'package-lock.json holds no entry for marked');
  assert.equal(entry.version, pkg.dependencies.marked, 'the lockfile and package.json disagree');
  assert.deepEqual(Object.keys(entry.dependencies ?? {}), [], 'marked gained a dependency tree');
});

test('the module imports as a function', async () => {
  const { marked } = await import('marked');
  assert.equal(typeof marked, 'function', 'marked did not import as a function');
});
