// A licence claim is three places or it is only a claim: the file that holds the text, the field a
// registry reads, and the line a visitor reads. This holds the three together, so the README cannot
// say MIT while the repository page offers no terms.
//
// It reads tracked files and nothing else - no guidance tree, because CI checks out the repository
// and not the rules slung beside it.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { IMAGE_POLICY } from '../src/build.js';

const LICENSE = readFileSync(new URL('../LICENSE', import.meta.url), 'utf8');
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const PLAN_URL = new URL('../docs/plan.md', import.meta.url);
const PLAN_PRESENT = existsSync(PLAN_URL);
const PLAN = PLAN_PRESENT ? readFileSync(PLAN_URL, 'utf8') : '';
const SKIP = PLAN_PRESENT ? false : 'docs/plan.md is local-only and not present in this checkout';
const AUTHORING = readFileSync(new URL('../docs/authoring.md', import.meta.url), 'utf8');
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

// `06-authoring/03`: `README.md` says "Adding work is adding a file", and the only statement of what
// that file holds was section 11 of a 500-line design document. `docs/authoring.md` is the page a
// writer reads while writing, and it is held to section 11 rather than trusted to agree with it: the
// closed sets and the field lists below are read out of the plan, so a word that moves in one page and
// not the other is a red run rather than an authoring article with a field nobody can use.

/**
 * One `## N.` section of the plan, up to the next `## `, with its line breaks folded: a sentence
 * that wraps is still one sentence, and the assertions below read sentences rather than lines.
 */
function section(markdown, number) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^##\\s+${number}\\.`).test(line));
  assert.notEqual(start, -1, `docs/plan.md has no \`## ${number}.\` section; the authoring page is held to it`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^##\s+/.test(line));
  return (end === -1 ? rest : rest.slice(0, end)).join(' ').replace(/\s+/g, ' ');
}

/** The backticked words of the sentence that opens on `lead`, from its colon to its full stop. */
function closedSet(markdown, name) {
  const at = markdown.indexOf(`\`${name}\` is a closed set`);
  assert.notEqual(at, -1, `docs/plan.md has no \`${name}\` closed set for the page to quote`);
  const rest = markdown.slice(at);
  const from = rest.indexOf(':');
  const sentence = rest.slice(from, rest.indexOf('.', from));
  return [...sentence.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
}

/** The run of backticked field names that follows `lead`, stopping before the sentence does. */
function fieldsAfter(markdown, lead) {
  const at = markdown.indexOf(lead);
  assert.notEqual(at, -1, `docs/plan.md has no "${lead}" line, so the fields cannot be read`);
  const rest = markdown.slice(at + lead.length);
  const run = rest.match(/`[^`]+`(?:\s*(?:,\s*|\s+and\s+)`[^`]+`)*/);
  assert.ok(run, `"${lead}" is followed by no backticked field name`);
  return [...run[0].matchAll(/`([^`]+)`/g)].map((match) => match[1]);
}

test('the authoring page quotes both closed sets from section 11, word for word', { skip: SKIP }, () => {
  const model = section(PLAN, 11);
  for (const name of ['status', 'type']) {
    const words = closedSet(model, name);
    assert.equal(words.length, 4, `section 11's \`${name}\` set reads ${words.length} word(s), and it states four`);
    for (const word of words) {
      assert.ok(
        AUTHORING.includes(`\`${word}\``),
        `docs/authoring.md never names \`${word}\`, so a writer cannot know it is one of the four \`${name}\` words`,
      );
    }
  }
});

test('every field section 11 names is a field the authoring page names', { skip: SKIP }, () => {
  const model = section(PLAN, 11);
  const leads = ['A project page carries', 'A project page may also carry', 'An article page carries', 'An article page may also carry'];
  const fields = leads.flatMap((lead) => fieldsAfter(model, lead));
  assert.ok(fields.length >= 16, `section 11 names ${fields.length} field(s) across its four lists, and it names more`);
  for (const field of fields) {
    assert.ok(
      AUTHORING.includes(`\`${field}\``),
      `docs/authoring.md never names \`${field}\`, which section 11 lists as a field a page carries`,
    );
  }
});

test('the authoring page says where a picture lives, and the README tours it', () => {
  assert.match(AUTHORING, /`content\/images\/`/, 'the authoring page never says which directory a picture is read from');
  assert.match(README, /docs\/authoring\.md/, 'the README says adding work is adding a file and never names the page saying what that file holds');
  if (PLAN_PRESENT) {
    assert.match(section(PLAN, 11), /docs\/authoring\.md/, 'section 11 does not name the page a writer is meant to read');
  }
});

test('the image policy is one set of numbers, and both pages state them', (t) => {
  for (const type of IMAGE_POLICY.types) {
    const word = type.replace('.', '');
    assert.ok(AUTHORING.includes(word), `docs/authoring.md never names ${word}, which src/build.js copies`);
    if (PLAN_PRESENT) {
      assert.ok(PLAN.includes(word), `docs/plan.md never names ${word}, which src/build.js copies`);
    }
  }
  assert.ok(
    AUTHORING.includes(String(IMAGE_POLICY.bytes)),
    'docs/authoring.md states no byte ceiling, so the limit the build refuses on is a number a writer cannot read',
  );
  if (!PLAN_PRESENT) return t.skip('docs/plan.md is local-only and not present in this checkout');
  assert.ok(
    PLAN.includes(String(IMAGE_POLICY.bytes)),
    'docs/plan.md states no byte ceiling, so the build refuses a picture the plan does not limit',
  );
});

const GUIDE = readFileSync(new URL('../docs/user-guide.md', import.meta.url), 'utf8');

// A citation is a promise that the cited file's line says what the sentence says it says. Bosun's
// doctor holds the live docs; CI checks out the repository and not that tool, so this holds the one
// form a plain reader can follow - `path:line` or `path:line,line` - against the tracked file itself.
test('every single-line citation in the user guide lands on a line that is not blank', () => {
  const pattern = /\b((?:src|test)\/[\w.-]+\.js|rundown\.mjs):(\d+)(?:,(\d+))?/g;
  const misses = [];
  for (const match of GUIDE.matchAll(pattern)) {
    const [, file, first, second] = match;
    const lines = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').split(/\r?\n/);
    for (const number of [first, second]) {
      if (number === undefined) continue;
      const line = lines[Number(number) - 1];
      if (line === undefined || line.trim() === '') {
        misses.push(`${file}:${number} is ${line === undefined ? 'past the end' : 'blank'}`);
      }
    }
  }
  assert.deepEqual(misses, [], `the user guide cites a line that says nothing: ${misses.join('; ')}`);
});
