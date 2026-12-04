// A licence claim is three places or it is only a claim: the file that holds the text, the field a
// registry reads, and the line a visitor reads. This holds the three together, so the README cannot
// say MIT while the repository page offers no terms.
//
// It reads tracked files and nothing else - no guidance tree, because CI checks out the repository
// and not the rules slung beside it.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const LICENSE = readFileSync(new URL('../LICENSE', import.meta.url), 'utf8');
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('LICENSE exists, and it is the MIT text', () => {
  assert.match(LICENSE, /^MIT License\r?\n/, 'LICENSE does not open with `MIT License`');
  assert.match(LICENSE, /Permission is hereby granted, free of charge/, 'LICENSE is not the MIT text');
});

test('package.json names the same licence the file holds', () => {
  assert.equal(pkg.license, 'MIT', 'package.json and LICENSE disagree');
});

test('the README says which licence, and names the file', () => {
  assert.match(README, /^MIT\b/m, 'the README licence section does not open with MIT');
  assert.match(README, /LICENSE/, 'the README claims a licence and never names the file');
});
