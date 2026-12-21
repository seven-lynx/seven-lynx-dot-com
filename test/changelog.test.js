// The changelog is the fold of the commit log, so it is a page with a grammar: one bullet per
// commit, newest first, under the heading the commit's own type names. This file holds that shape.
//
// It reads a file and nothing else. CI checks out one commit (`actions/checkout` defaults to
// `fetch-depth: 1`), so a test that asked git for the log would pass about a history it cannot see.
// The shape is what is checkable here; `.githooks/pre-commit` is what asks the commit itself.
//
// The join to `package.json`'s `version` is conditional on purpose: no dated section means the site
// has not shipped, and the first release is what writes one. Once one exists, the two must agree.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const CHANGELOG = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

/** The categories Keep a Changelog names, plus the two a commit type writes. */
const CATEGORIES = ['Added', 'Changed', 'Deprecated', 'Removed', 'Fixed', 'Security', 'Docs', 'Tests'];

/** `[1.2.3] - 2026-12-03`, and nothing else in a heading is read as a release. */
const DATED = /^\[(\d+)\.(\d+)\.(\d+)\] - (\d{4}-\d{2}-\d{2})$/;

/** The changelog as sections: each `## ` heading, and the body up to the next one. */
function releases(markdown) {
  const sections = [];
  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^##\s+(.+)$/.exec(line.trim());
    if (heading !== null) {
      sections.push({ heading: heading[1].trim(), body: [] });
      continue;
    }
    if (sections.length > 0) sections.at(-1).body.push(line);
  }
  return sections.map(({ heading, body }) => ({ heading, body: body.join('\n') }));
}

/** The `### ` categories inside one release, each with the bullets under it. */
function categories(body) {
  const sections = [];
  for (const line of body.split(/\r?\n/)) {
    const heading = /^###\s+(.+)$/.exec(line.trim());
    if (heading !== null) {
      sections.push({ name: heading[1].trim(), body: [] });
      continue;
    }
    if (sections.length > 0) sections.at(-1).body.push(line);
  }
  return sections.map(({ name, body }) => ({ name, body: body.join('\n') }));
}

/** Every `- ` line in a body: the bullet, and the only place a commit is written down. */
function bullets(body) {
  return body.split(/\r?\n/).filter((line) => line.startsWith('- '));
}

const SECTIONS = releases(CHANGELOG);
const DATED_SECTIONS = SECTIONS.filter(({ heading }) => DATED.test(heading));

test('CHANGELOG.md opens with its title', () => {
  const [first] = CHANGELOG.split(/\r?\n/);
  assert.equal(first.trim(), '# Changelog', 'CHANGELOG.md does not open with `# Changelog`');
});

test('the changelog has one Unreleased section, and it comes first', () => {
  const unreleased = SECTIONS.filter(({ heading }) => heading === '[Unreleased]');
  assert.equal(
    unreleased.length,
    1,
    `CHANGELOG.md has ${unreleased.length} \`## [Unreleased]\` sections, and a running file has one`,
  );
  assert.equal(
    SECTIONS[0].heading,
    '[Unreleased]',
    'the newest section is not `## [Unreleased]`, so the next commit has nowhere to append',
  );
});

test('every section heading is Unreleased or a dated version', () => {
  for (const { heading } of SECTIONS) {
    assert.ok(
      heading === '[Unreleased]' || DATED.test(heading),
      `\`## ${heading}\` is neither \`## [Unreleased]\` nor \`## [x.y.z] - YYYY-MM-DD\`, so nothing can read it`,
    );
  }
});

test('every section names its categories, and each one holds a bullet', () => {
  for (const { heading, body } of SECTIONS) {
    const named = categories(body);
    assert.notEqual(named.length, 0, `\`## ${heading}\` names no \`### Added\`-style category`);
    for (const { name, body: text } of named) {
      assert.ok(
        CATEGORIES.includes(name),
        `\`## ${heading}\` has \`### ${name}\`, which is not one of: ${CATEGORIES.join(', ')}`,
      );
      assert.notEqual(bullets(text).length, 0, `\`### ${name}\` under \`## ${heading}\` holds no bullet`);
    }
  }
});

test('every bullet is one line, whole, and said only once', () => {
  const seen = new Map();
  for (const { heading, body } of SECTIONS) {
    for (const bullet of bullets(body)) {
      const text = bullet.slice(2).trim();
      assert.notEqual(text, '', `\`## ${heading}\` has a bullet with nothing after it`);
      assert.match(text, /(\.|\))$/, `\`${text}\` stops mid-sentence, so it was folded and cut`);
      assert.ok(
        !seen.has(text),
        `\`${text}\` is written twice (\`## ${seen.get(text)}\` and \`## ${heading}\`), so history repeats`,
      );
      seen.set(text, heading);
    }
  }
});

test('a category is named once in a release, however many commits wrote it', () => {
  for (const { heading, body } of SECTIONS) {
    const names = categories(body).map(({ name }) => name);
    const repeated = names.filter((name, index) => names.indexOf(name) !== index);
    assert.deepEqual(
      repeated,
      [],
      `\`## ${heading}\` names \`### ${repeated[0]}\` more than once, so one category is split across two places`,
    );
  }
});

test('a bullet states one commit, so a sentence appended to another one is refused', () => {
  for (const { heading, body } of SECTIONS) {
    for (const bullet of bullets(body)) {
      const text = bullet.slice(2).trim();
      assert.doesNotMatch(
        text,
        /\. [a-z]/,
        `\`## ${heading}\` has a bullet that ends a sentence and starts the next in lowercase - a second commit's line spliced on rather than written as its own bullet: \`${text.slice(0, 60)}...\``,
      );
    }
  }
});

test('the page spells a section the way the file it names heads it', () => {
  const template = readFileSync(new URL('../.github/PULL_REQUEST_TEMPLATE.md', import.meta.url), 'utf8');
  const headings = [...template.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].trim());
  assert.ok(
    headings.includes('Behavior'),
    '`.github/PULL_REQUEST_TEMPLATE.md` heads no `## Behavior`, so the section the changelog cites has moved',
  );
  for (const word of headings) {
    const british = word.replace(/or/g, 'our');
    if (british === word) continue;
    assert.ok(
      !CHANGELOG.includes(british),
      `CHANGELOG.md spells \`${british}\` where \`.github/PULL_REQUEST_TEMPLATE.md\` heads \`${word}\``,
    );
  }
});

test('the dated versions descend, so the file reads newest first', () => {
  const versions = DATED_SECTIONS.map(({ heading }) => {
    const [, major, minor, patch] = DATED.exec(heading);
    return { heading, parts: [Number(major), Number(minor), Number(patch)] };
  });
  for (let index = 1; index < versions.length; index += 1) {
    const [older, newer] = [versions[index].parts, versions[index - 1].parts];
    const order = older[0] - newer[0] || older[1] - newer[1] || older[2] - newer[2];
    assert.ok(
      order < 0,
      `\`${versions[index].heading}\` comes after \`${versions[index - 1].heading}\`, so the file reads oldest first`,
    );
  }
});

test('a dated section, once there is one, is the version package.json carries', () => {
  if (DATED_SECTIONS.length === 0) {
    assert.equal(pkg.version, '0.0.0', 'a version was cut without a dated section to record it');
    return;
  }
  const [, major, minor, patch] = DATED.exec(DATED_SECTIONS[0].heading);
  assert.equal(
    `${major}.${minor}.${patch}`,
    pkg.version,
    `the newest section is ${major}.${minor}.${patch} and package.json says ${pkg.version}: bump one, bump both`,
  );
});

/**
 * The lines before the first `## ` heading: the file speaking about itself in the present tense. A
 * section is the fold's history, so a bullet inside one may quote a sentence the file has retired;
 * a claim about what the file is now belongs above the first heading.
 */
function preamble(markdown) {
  const lines = markdown.split(/\r?\n/);
  const first = lines.findIndex((line) => /^##\s+/.test(line.trim()));
  return lines.slice(0, first === -1 ? lines.length : first).join('\n');
}

const PREAMBLE = preamble(CHANGELOG);

test('a file that carries a dated section does not also say the site has not shipped', () => {
  if (DATED_SECTIONS.length === 0) return;
  assert.doesNotMatch(
    CHANGELOG,
    /has not shipped/i,
    `CHANGELOG.md carries \`## ${DATED_SECTIONS[0].heading}\`, so no line in it may say the site has not shipped`,
  );
  assert.doesNotMatch(
    PREAMBLE,
    /\b0\.0\.0\b/,
    'CHANGELOG.md carries a dated section, and its preamble still names `0.0.0`: the lines before the first section state the open section and the version this file has released, while a bullet quoting the old field is history rather than a claim about the file',
  );
});

