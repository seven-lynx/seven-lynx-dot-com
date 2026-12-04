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
import { existsSync, readFileSync, readdirSync } from 'node:fs';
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
    const value = pair[2].trim();
    // Section 11 writes a value quoted (`status: "in-development"`). The quote is the file's
    // punctuation, not part of the word, so the field holds what a reader would say out loud.
    const quoted = /^"([^"]*)"$/.exec(value);
    fields.set(pair[1], quoted === null ? value : quoted[1]);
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

// The inventory (`01-foundation/04`). The work is a file each, and one closed set of status words:
// the plan states the four, a page carries one of them, and a fifth word fails here rather than
// rendering as an empty badge on a card. Section 7 of the plan names the release each `released`
// rests on, so the word is a fact about a tag instead of an impression of the work.

const PROJECTS = fileURLToPath(new URL('../content/projects/', import.meta.url));

/** Every project page, with its front matter parsed: the file's name is its slug. */
function projects() {
  assert.ok(existsSync(PROJECTS), 'content/projects/ is not there, so the site presents no work');
  return readdirSync(PROJECTS)
    .filter((entry) => entry.endsWith('.md'))
    .sort()
    .map((file) => ({
      file,
      fields: frontMatter(readFileSync(join(PROJECTS, file), 'utf8'), `content/projects/${file}`),
    }));
}

/** The closed set, read from the sentence the plan states it in - never copied from here. */
function statusWords() {
  const stated = /`released`,\s*`in-development`,\s*`experimental`\s+or\s+`archived`/.exec(PLAN);
  assert.ok(stated !== null, 'docs/plan.md never states the status words as one closed set');
  return [...stated[0].matchAll(/`([a-z-]+)`/g)].map((match) => match[1]);
}

test('the plan states one closed set of status words, and the second vocabulary is gone', () => {
  const words = statusWords();
  assert.equal(new Set(words).size, 4, `the plan states ${words.length} status words, and the set is four`);
  const stale = ['`Released`', '`In development`', '`Archived`', 'released, in development, experimental, or archived'];
  for (const label of stale) {
    assert.ok(!PLAN.includes(label), `docs/plan.md still carries the second vocabulary: ${label}`);
  }
});

test('every project page is named for its slug, and carries the fields section 11 states', () => {
  const found = projects();
  assert.notEqual(found.length, 0, 'content/projects/ holds no markdown, so the work is not inventoried');
  const required = requiredFields('project');
  for (const { file, fields } of found) {
    for (const key of required) {
      assert.ok(
        fields.get(key) !== undefined && fields.get(key) !== '',
        `content/projects/${file} carries no \`${key}:\``,
      );
    }
    assert.equal(
      fields.get('slug'),
      file.replace(/\.md$/, ''),
      `content/projects/${file} is named for another slug: ${fields.get('slug')}`,
    );
    assert.match(
      fields.get('featured'),
      /^(true|false)$/,
      `content/projects/${file} says \`featured: ${fields.get('featured')}\`, which is not true or false`,
    );
    assert.match(
      fields.get('tags'),
      /^\[[^\]]+\]$/,
      `content/projects/${file} does not hold its tags as one inline list`,
    );
  }
});

test('every status is one of the words the plan states', () => {
  const words = statusWords();
  for (const { file, fields } of projects()) {
    const status = fields.get('status');
    assert.ok(
      words.includes(status),
      `content/projects/${file} says \`status: ${status}\`, and the plan states ${words.join(', ')}`,
    );
  }
});

test('every project summary is one sentence, and it fits a card', () => {
  for (const { file, fields } of projects()) {
    const summary = fields.get('summary');
    assert.match(
      summary,
      /^[^.!?]+\.$/,
      `the summary in content/projects/${file} is not one sentence ending in a period`,
    );
    assert.ok(
      summary.length <= 120,
      `the summary in content/projects/${file} is ${summary.length} characters, and a card holds 120`,
    );
  }
});

test('the featured strip holds one to three projects', () => {
  const featured = projects().filter(({ fields }) => fields.get('featured') === 'true');
  assert.ok(
    featured.length >= 1 && featured.length <= 3,
    `${featured.length} project(s) are featured, and section 6 shows one to three`,
  );
});

// The schema (`01-foundation/05`). `status` above is the first closed set; the rest of the shape is
// stated in the same section of the plan, and every set below is read out of the sentence that
// states it rather than copied here. A field written in two places is a field that drifts, and the
// drift a reader sees is a card with a blank where the type or the word should be.

/** The backticked words in a captured sentence, in the order the plan says them. */
function wordsIn(sentence) {
  return [...sentence.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
}

/** `A project page carries ...` / `A guide page carries ...`: the required set, from the plan. */
function requiredFields(kind) {
  const stated = new RegExp(`A\\s+${kind}\\s+page\\s+carries\\s+([\\s\\S]*?)\\.`).exec(PLAN);
  assert.ok(stated !== null, `docs/plan.md never states the fields a ${kind} page carries`);
  const fields = wordsIn(stated[1]);
  assert.notEqual(fields.length, 0, `docs/plan.md states no field a ${kind} page carries`);
  return fields;
}

/** The keys a page may leave out. `images.N.path` stands for any number, so it is read as one. */
function optionalKeys(kind) {
  const stated = new RegExp(
    `A\\s+${kind}\\s+page\\s+may\\s+also\\s+carry\\s+([\\s\\S]*?),\\s*and\\s+a\\s+page`,
  ).exec(PLAN);
  assert.ok(stated !== null, `docs/plan.md never states the keys a ${kind} page may leave out`);
  return wordsIn(stated[1]).map(
    (key) => new RegExp(`^${key.replace(/\./g, '\\.').replace('N', '\\d+')}$`),
  );
}

/** The closed set of project types, read from the sentence the plan states it in. */
function typeWords() {
  const stated = /`type` is a closed set beside `status`:([\s\S]*?)\./.exec(PLAN);
  assert.ok(stated !== null, 'docs/plan.md never states the project types as one closed set');
  return wordsIn(stated[1]);
}

/** Every project page with its body, for the checks that read headings rather than fields. */
function projectPages() {
  return projects().map(({ file, fields }) => ({
    file,
    fields,
    text: readFileSync(join(PROJECTS, file), 'utf8'),
  }));
}

test('the plan states one closed set of project types, and the open-ended list is gone', () => {
  const words = typeWords();
  assert.equal(new Set(words).size, 4, `the plan states ${words.length} project types, and the set is four`);
  assert.ok(
    !PLAN.includes('such as application, library, CLI, or experiment'),
    'docs/plan.md still offers the open-ended type list, so section 7 filters by a second vocabulary',
  );
});

test('every project type is one of the words the plan states', () => {
  const words = typeWords();
  for (const { file, fields } of projects()) {
    const type = fields.get('type');
    assert.ok(
      words.includes(type),
      `content/projects/${file} says \`type: ${type}\`, and the plan states ${words.join(', ')}`,
    );
  }
});

test('a project page carries no field section 11 does not name', () => {
  const named = [
    ...requiredFields('project').map((key) => new RegExp(`^${key}$`)),
    ...optionalKeys('project'),
  ];
  for (const { file, fields } of projects()) {
    for (const key of fields.keys()) {
      assert.ok(
        named.some((matcher) => matcher.test(key)),
        `content/projects/${file} carries \`${key}:\`, and section 11 names no such field`,
      );
    }
  }
});

// The guides (`01-foundation/05`). The same section states the fields a guide carries, and the first
// guide is the file that proves the sentence is written in a shape a page can meet. A guide that
// arrives carrying a field the plan never named is the same drift as a project page that does.

const GUIDES = fileURLToPath(new URL('../content/guides/', import.meta.url));

/** Every guide page: the file's name is its slug, and the body is kept for its headings. */
function guides() {
  if (!existsSync(GUIDES)) return [];
  return readdirSync(GUIDES)
    .filter((entry) => entry.endsWith('.md'))
    .sort()
    .map((file) => {
      const text = readFileSync(join(GUIDES, file), 'utf8');
      return { file, text, fields: frontMatter(text, `content/guides/${file}`) };
    });
}

test('the plan states the fields a guide page carries, and the guides carry all of them', () => {
  const required = requiredFields('guide');
  const named = [...required.map((key) => new RegExp(`^${key}$`)), ...optionalKeys('guide')];
  const found = guides();
  assert.notEqual(found.length, 0, 'content/guides/ holds no markdown, so the writing is not inventoried');
  for (const { file, fields } of found) {
    for (const key of required) {
      assert.ok(
        fields.get(key) !== undefined && fields.get(key) !== '',
        `content/guides/${file} carries no \`${key}:\`, and section 11 says a guide page carries it`,
      );
    }
    assert.equal(
      fields.get('slug'),
      file.replace(/\.md$/, ''),
      `content/guides/${file} is named for another slug: ${fields.get('slug')}`,
    );
    assert.match(
      fields.get('featured'),
      /^(true|false)$/,
      `content/guides/${file} says \`featured: ${fields.get('featured')}\`, which is not true or false`,
    );
    assert.match(
      fields.get('reading_time'),
      /^\d+$/,
      `content/guides/${file} says \`reading_time: ${fields.get('reading_time')}\`, and a reading time is a number of minutes`,
    );
    assert.match(
      fields.get('table_of_contents'),
      /^(true|false)$/,
      `content/guides/${file} says \`table_of_contents: ${fields.get('table_of_contents')}\`, which is not true or false`,
    );
    for (const key of fields.keys()) {
      assert.ok(
        named.some((matcher) => matcher.test(key)),
        `content/guides/${file} carries \`${key}:\`, and section 11 names no such field`,
      );
    }
  }
});

test('a guide opens on Overview, and carries a contents list a reader can use', () => {
  assert.ok(
    /A guide opens on `## Overview` and carries at least two more `##` headings/.test(PLAN),
    'docs/plan.md never states the heading a guide opens on, or how many more it carries',
  );
  for (const { file, text } of guides()) {
    const headings = [...text.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].trim());
    assert.equal(headings[0], 'Overview', `content/guides/${file} does not open on \`## Overview\``);
    assert.ok(
      headings.length >= 3,
      `content/guides/${file} carries ${headings.length} heading(s), and a contents list of one is not a list`,
    );
  }
});

test('a date is YYYY-MM-DD, and a tag is one lowercase word', () => {
  assert.ok(PLAN.includes('A date is `YYYY-MM-DD`'), 'docs/plan.md never states the date format');
  assert.ok(PLAN.includes('a tag is one lowercase word'), 'docs/plan.md never states the shape of a tag');
  const pages = [
    ...projectPages().map(({ file, fields }) => ({ where: `content/projects/${file}`, fields })),
    ...guides().map(({ file, fields }) => ({ where: `content/guides/${file}`, fields })),
  ];
  for (const { where, fields } of pages) {
    const tags = fields.get('tags') ?? '';
    assert.match(
      tags,
      /^\[[a-z0-9-]+(?:, [a-z0-9-]+)*\]$/,
      `${where} holds \`tags: ${tags}\`, and a tag is one lowercase word with dashes for spaces`,
    );
  }
  for (const { file, fields } of guides()) {
    for (const key of ['published', 'updated']) {
      const value = fields.get(key);
      if (value === undefined) continue;
      assert.match(
        value,
        /^\d{4}-\d{2}-\d{2}$/,
        `content/guides/${file} says \`${key}: ${value}\`, and a date is \`YYYY-MM-DD\``,
      );
    }
  }
});

