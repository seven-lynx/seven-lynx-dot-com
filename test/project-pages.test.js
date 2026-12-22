// The rollout contract: every public product repository has a project page carrying the dossier
// fields (version, stack, platforms, hero image with alt text, repository link) and an Overview.
// A page added without the fields, or a public repo left without a page, fails here.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../content/projects/', import.meta.url));
const EXPECTED = ['calotype', 'clipspindle', 'houndmind', 'roam', 'shotkit', 'skipparr', 'skyhook', 'videodyne'];

test('every public product repository has a rolled project page', () => {
  const files = readdirSync(ROOT).filter((name) => name.endsWith('.md')).map((name) => name.replace(/\.md$/, ''));
  assert.deepEqual(files.sort(), [...EXPECTED].sort(), 'the project pages do not match the eight public product repos');
  for (const slug of EXPECTED) {
    const text = readFileSync(path.join(ROOT, `${slug}.md`), 'utf8');
    for (const field of ['version:', 'stack:', 'platforms:', 'images.1.path:', 'images.1.alt:', 'links.repository:']) {
      assert.ok(text.includes(field), `${slug} is missing ${field}`);
    }
    assert.match(text, /^## Overview$/m, `${slug} has no Overview section`);
  }
});
