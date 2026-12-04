// `.clinerules/00-core.md` section 1 says the work is a file in `content/`, never an edit to a
// template, and the site's own identity is the first of those files. This is where `content/`
// begins, so this is where its shape is held: the identity, the one-line pitch, and the two pages
// that already state them, because a tour that says one thing while the site says another is the
// drift a reader meets first.
//
// It reads tracked files and nothing else. `.clinerules/` is excluded and untracked - `node
// rundown.mjs guard` proves it - so CI could not read it, and a test that quoted it would pass here
// and fail in the checkout.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const SITE = readFileSync(new URL('../content/site.md', import.meta.url), 'utf8');
const PLAN = readFileSync(new URL('../docs/plan.md', import.meta.url), 'utf8');
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const CONTENT = fileURLToPath(new URL('../content/', import.meta.url));

/** The front matter of a content file: the flat `key: value` lines between the two `---` fences. */
function frontMatter(markdown, name) {
  const fence = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(markdown);
  assert.ok(fence !== null, `${name} does not open with a \`---\` fence and close one`);
  const fields = new Map();
  for (const line of fence[1].split(/\r?\n/)) {
    if (line.trim() === '') continue;
    const pair = /^([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)*):\s*(.*)$/.exec(line);
    assert.ok(pair !== null, `${name} holds \`${line}\`, which is not a flat \`key: value\` line`);
    fields.set(pair[1], pair[2].trim());
  }
  return fields;
}

const FIELDS = frontMatter(SITE, 'content/site.md');
const PITCH = FIELDS.get('summary');

test('content/site.md names the identity', () => {
  assert.equal(
    FIELDS.get('title'),
    'seven-lynx',
    'content/site.md does not carry `title: seven-lynx`, so the header has no name to print',
  );
});

test('the pitch is one line, one sentence, and it ends', () => {
  assert.ok(PITCH !== undefined && PITCH !== '', 'content/site.md carries no `summary:`, so it states no pitch');
  assert.match(PITCH, /^[^.!?]+\.$/, `\`${PITCH}\` is not one sentence ending in a period`);
  assert.ok(PITCH.length <= 120, `the pitch is ${PITCH.length} characters, and one line is at most 120`);
});

test('the README opens on the same words, so the tour cannot drift', () => {
  assert.ok(
    README.includes(PITCH),
    `README.md does not carry \`${PITCH}\`, so the tour describes another site than the one content/site.md names`,
  );
});

test('the plan states the line, and no longer ships the placeholder', () => {
  assert.ok(PLAN.includes(PITCH), `docs/plan.md never states \`${PITCH}\`, so the design doc chose no line`);
  assert.ok(!PLAN.includes('I build useful software'), 'docs/plan.md still offers the placeholder pitch');
  assert.ok(
    !PLAN.includes('Treat this as placeholder copy'),
    'docs/plan.md still calls its own positioning a placeholder, so nothing is decided',
  );
});

test('every character in the content tree is ASCII, because a mangled dash is silent', () => {
  const files = readdirSync(CONTENT, { recursive: true }).filter((entry) => entry.endsWith('.md'));
  assert.notEqual(files.length, 0, 'content/ holds no markdown, so there is no site to build');
  for (const file of files) {
    const text = readFileSync(join(CONTENT, file), 'utf8');
    const found = [...text].filter((char) => char.codePointAt(0) > 0x7f);
    const kinds = [...new Set(found)].join(' ');
    assert.equal(found.length, 0, `content/${file} holds ${found.length} non-ASCII character(s): ${kinds}`);
  }
});
