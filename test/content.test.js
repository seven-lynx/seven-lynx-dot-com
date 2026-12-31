// `.clinerules/00-core.md` section 1 says the work is a file in `content/`, never an edit to a
// template, and the site's own identity is the first of those files. This is where `content/`
// begins, so this is where its shape is held: the identity, the one-line pitch, and the two pages
// that already state them, because a tour that says one thing while the site says another is the
// drift a reader meets first.
//
// It reads tracked files and nothing else. `.clinerules/` is excluded and untracked - `node
// rundown.mjs guard` proves it - so CI could not read it, and a test that quoted it would pass here
// and fail in the checkout.
//
// The front matter is read by `src/frontmatter.js` and not by a copy of the grammar kept here: a
// second reader is a second answer to one question, and the parser the build will use is the one to
// hold a page to. `test/frontmatter.test.js` proves that module on its own terms; this file proves
// every page under `content/` meets it.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseFrontMatter } from '../src/frontmatter.js';
import { readingMinutes } from '../src/reading-time.js';
import { PRIMARY } from '../src/render.js';

const SITE = readFileSync(new URL('../content/site.md', import.meta.url), 'utf8');
const PLAN_URL = new URL('../docs/plan.md', import.meta.url);
const PLAN_PRESENT = existsSync(PLAN_URL);
const PLAN = PLAN_PRESENT ? readFileSync(PLAN_URL, 'utf8') : '';
const SKIP = PLAN_PRESENT ? false : 'docs/plan.md is local-only and not present in this checkout';
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const CONTENT = fileURLToPath(new URL('../content/', import.meta.url));

const FIELDS = parseFrontMatter(SITE, { file: 'content/site.md' }).fields;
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

test('the plan states the line, and no longer ships the placeholder', { skip: SKIP }, () => {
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
      fields: parseFrontMatter(readFileSync(join(PROJECTS, file), 'utf8'), { file: `content/projects/${file}` })
        .fields,
    }));
}

/** The closed set, read from the sentence the plan states it in - never copied from here. */
function statusWords() {
  const stated = /`released`,\s*`in-development`,\s*`experimental`\s+or\s+`archived`/.exec(PLAN);
  assert.ok(stated !== null, 'docs/plan.md never states the status words as one closed set');
  return [...stated[0].matchAll(/`([a-z-]+)`/g)].map((match) => match[1]);
}

test('the plan states one closed set of status words, and the second vocabulary is gone', { skip: SKIP }, () => {
  const words = statusWords();
  assert.equal(new Set(words).size, 4, `the plan states ${words.length} status words, and the set is four`);
  const stale = ['`Released`', '`In development`', '`Archived`', 'released, in development, experimental, or archived'];
  for (const label of stale) {
    assert.ok(!PLAN.includes(label), `docs/plan.md still carries the second vocabulary: ${label}`);
  }
});

test('every project page is named for its slug, and carries the fields section 11 states', { skip: SKIP }, () => {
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
    assert.ok(
      Array.isArray(fields.get('tags')) && fields.get('tags').length > 0,
      `content/projects/${file} does not hold its tags as one inline list`,
    );
  }
});

test('every status is one of the words the plan states', { skip: SKIP }, () => {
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

/** `A project page carries ...` / `An article page carries ...`: the required set, from the plan. */
function requiredFields(kind) {
  const stated = new RegExp(`A(?:n)?\\s+${kind}\\s+page\\s+carries\\s+([\\s\\S]*?)\\.`).exec(PLAN);
  assert.ok(stated !== null, `docs/plan.md never states the fields a ${kind} page carries`);
  const fields = wordsIn(stated[1]);
  assert.notEqual(fields.length, 0, `docs/plan.md states no field a ${kind} page carries`);
  return fields;
}

/** The keys a page may leave out. `images.N.path` stands for any number, so it is read as one. */
function optionalKeys(kind) {
  const stated = new RegExp(
    `A(?:n)?\\s+${kind}\\s+page\\s+may\\s+also\\s+carry\\s+([\\s\\S]*?),\\s*and\\s+a\\s+page`,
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

test('the plan states one closed set of project types, and the open-ended list is gone', { skip: SKIP }, () => {
  const words = typeWords();
  assert.equal(new Set(words).size, 4, `the plan states ${words.length} project types, and the set is four`);
  assert.ok(
    !PLAN.includes('such as application, library, CLI, or experiment'),
    'docs/plan.md still offers the open-ended type list, so section 7 filters by a second vocabulary',
  );
});

test('every project type is one of the words the plan states', { skip: SKIP }, () => {
  const words = typeWords();
  for (const { file, fields } of projects()) {
    const type = fields.get('type');
    assert.ok(
      words.includes(type),
      `content/projects/${file} says \`type: ${type}\`, and the plan states ${words.join(', ')}`,
    );
  }
});

test('a project page carries no field section 11 does not name', { skip: SKIP }, () => {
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

// The articles (`01-foundation/05`). The same section states the fields an article carries, and the first
// article is the file that proves the sentence is written in a shape a page can meet. An article that
// arrives carrying a field the plan never named is the same drift as a project page that does.

const ARTICLES = fileURLToPath(new URL('../content/articles/', import.meta.url));

/** Every article page: the file's name is its slug, and the body is kept for its headings. */
function articles() {
  if (!existsSync(ARTICLES)) return [];
  return readdirSync(ARTICLES)
    .filter((entry) => entry.endsWith('.md'))
    .sort()
    .map((file) => {
      const text = readFileSync(join(ARTICLES, file), 'utf8');
      return { file, text, fields: parseFrontMatter(text, { file: `content/articles/${file}` }).fields };
    });
}

test('the plan states the fields an article page carries, and the articles carry all of them', { skip: SKIP }, () => {
  const required = requiredFields('article');
  const named = [...required.map((key) => new RegExp(`^${key}$`)), ...optionalKeys('article')];
  const found = articles();
  assert.notEqual(found.length, 0, 'content/articles/ holds no markdown, so the writing is not inventoried');
  for (const { file, text, fields } of found) {
    for (const key of required) {
      assert.ok(
        fields.get(key) !== undefined && fields.get(key) !== '',
        `content/articles/${file} carries no \`${key}:\`, and section 11 says an article page carries it`,
      );
    }
    assert.equal(
      fields.get('slug'),
      file.replace(/\.md$/, ''),
      `content/articles/${file} is named for another slug: ${fields.get('slug')}`,
    );
    assert.match(
      fields.get('featured'),
      /^(true|false)$/,
      `content/articles/${file} says \`featured: ${fields.get('featured')}\`, which is not true or false`,
    );
    assert.match(
      fields.get('reading_time'),
      /^\d+$/,
      `content/articles/${file} says \`reading_time: ${fields.get('reading_time')}\`, and a reading time is a number of minutes`,
    );
    assert.equal(
      fields.get('reading_time'),
      String(readingMinutes(parseFrontMatter(text, { file: `content/articles/${file}` }).body)),
      `content/articles/${file} says \`reading_time: ${fields.get('reading_time')}\` and its own body measures ${readingMinutes(parseFrontMatter(text, { file: `content/articles/${file}` }).body)} minutes, and section 11 says the number is measured rather than stated`,
    );
    assert.match(
      fields.get('table_of_contents'),
      /^(true|false)$/,
      `content/articles/${file} says \`table_of_contents: ${fields.get('table_of_contents')}\`, which is not true or false`,
    );
    for (const key of fields.keys()) {
      assert.ok(
        named.some((matcher) => matcher.test(key)),
        `content/articles/${file} carries \`${key}:\`, and section 11 names no such field`,
      );
    }
  }
});

// `04-publishing/04`: section 17 recommends a first release whose Articles index carries "several useful
// articles", and one article is not several. The floor is asserted here, against the library itself,
// because the count is what the sentence is about - the six project pages were already documented when
// that step opened, and the writing was the half that was owed.
//
// `09-library/05`: the floor is one fewer than the count, so a single page can be retired without a red
// suite and no more than that. The library holds seven after this slice, and a floor left at three would
// let it lose four pages while the suite stayed green.
//
// `10-field-guides/10`: the series is six pages of one article, so the count is thirteen and the floor is
// twelve.
//
// `17-retire-the-internal-articles/02`: six of those thirteen opened by naming a file of this tree rather
// than a problem a reader has, and they were retired, so the count is seven - the six field-guide pages and
// `self-hosted-first` - and the floor is the count itself: the library is what section 8 states, and a page
// leaving it is a red suite rather than a quiet decision.

test('the library holds several articles, which is the first release section 17 asks for', { skip: SKIP }, () => {
  assert.ok(
    PLAN.includes('an Articles index with several useful articles'),
    'docs/plan.md section 17 no longer recommends several articles, so the floor below has no sentence behind it',
  );
  const found = articles();
  assert.ok(
    found.length >= 7,
    `content/articles/ holds ${found.length} article(s), and section 8 states seven - the six field-guide pages and self-hosted-first`,
  );
});

test('an article opens on Overview, and carries a contents list a reader can use', { skip: SKIP }, () => {
  assert.ok(
    /An article opens on `## Overview` and carries at least two more `##` headings/.test(PLAN),
    'docs/plan.md never states the heading an article opens on, or how many more it carries',
  );
  for (const { file, text } of articles()) {
    const headings = [...text.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].trim());
    assert.equal(headings[0], 'Overview', `content/articles/${file} does not open on \`## Overview\``);
    assert.ok(
      headings.length >= 3,
      `content/articles/${file} carries ${headings.length} heading(s), and a contents list of one is not a list`,
    );
  }
});

test('a date is YYYY-MM-DD, and a tag is one lowercase word', { skip: SKIP }, () => {
  assert.ok(PLAN.includes('A date is `YYYY-MM-DD`'), 'docs/plan.md never states the date format');
  assert.ok(PLAN.includes('a tag is one lowercase word'), 'docs/plan.md never states the shape of a tag');
  const pages = [
    ...projectPages().map(({ file, fields }) => ({ where: `content/projects/${file}`, fields })),
    ...articles().map(({ file, fields }) => ({ where: `content/articles/${file}`, fields })),
  ];
  for (const { where, fields } of pages) {
    const tags = fields.get('tags') ?? [];
    assert.ok(Array.isArray(tags) && tags.length > 0, `${where} holds no \`tags:\` list, and a card filters by one`);
    for (const tag of tags) {
      assert.match(
        tag,
        /^[a-z0-9-]+$/,
        `${where} holds the tag \`${tag}\`, and a tag is one lowercase word with dashes for spaces`,
      );
    }
  }
  for (const { file, fields } of articles()) {
    for (const key of ['published', 'updated']) {
      const value = fields.get(key);
      if (value === undefined) continue;
      assert.match(
        value,
        /^\d{4}-\d{2}-\d{2}$/,
        `content/articles/${file} says \`${key}: ${value}\`, and a date is \`YYYY-MM-DD\``,
      );
    }
  }
});


// `10-field-guides/10`: a series is a tree or it is a list, and `renderSeries` refuses a broken one while
// it renders - but a tree is a claim about `content/`, so the content suite holds it as well. The
// renderer's own refusals are `test/pages.test.js`'s; what this reads is the tree the library actually
// holds, so a series that loses its root or gains a gap in its numbering is a red run rather than a page
// that prints six parts of five.

test('a series is a tree: a root of its own, and parts numbered from one', () => {
  const found = articles();
  const slugs = new Set(found.map(({ fields }) => fields.get('slug')));
  const series = new Map();
  for (const { file, fields } of found) {
    const named = fields.get('series');
    const part = fields.get('series.part');
    if (named === undefined) {
      assert.equal(part, undefined, `content/articles/${file} carries \`series.part:\` and no \`series:\``);
      continue;
    }
    assert.ok(
      slugs.has(named),
      `content/articles/${file} says \`series: ${named}\`, and no article carries that slug - a series is named for the page it starts at`,
    );
    assert.match(
      part ?? '',
      /^[1-9]\d*$/,
      `content/articles/${file} says \`series.part: ${part}\`, and a part is a whole number from 1`,
    );
    const parts = series.get(named) ?? [];
    parts.push({ file, part: Number(part), slug: fields.get('slug') });
    series.set(named, parts);
  }
  for (const [root, parts] of series) {
    assert.ok(
      parts.length >= 2,
      `\`series: ${root}\` holds ${parts.length} page, and a tree of one entry is not a tree`,
    );
    assert.ok(
      parts.some(({ slug }) => slug === root),
      `\`series: ${root}\` has no page of its own, so the tree has no root to name it`,
    );
    const numbers = parts.map(({ part }) => part).sort((left, right) => left - right);
    assert.deepEqual(
      numbers,
      numbers.map((_, index) => index + 1),
      `\`series: ${root}\` is numbered ${numbers.join(', ')}, and a series is numbered from 1 with no gap and no duplicate`,
    );
  }
});

// The two pages that are the site rather than the work (`02-pages/05`). Section 11 states a `title`, a
// `summary` and the body under the fence, and one optional pair on the contact page. The `title` is the
// word the navigation prints for the route, and the navigation is one table in `src/render.js`, so this
// file reads that table instead of restating it: a heading and the link beside it cannot disagree.

/** One prose page: where it is, the route it answers, its fields, and the body under the fence. */
function prosePages() {
  return [
    { file: 'about.md', path: '/about/' },
    { file: 'contact.md', path: '/contact/' },
  ].map(({ file, path }) => {
    const text = readFileSync(join(CONTENT, file), 'utf8');
    return { file, path, text, fields: parseFrontMatter(text, { file: `content/${file}` }).fields };
  });
}

test('the plan states what the two prose pages carry, and the pages carry it', { skip: SKIP }, () => {
  assert.ok(
    PLAN.includes('`content/about.md` and `content/contact.md` are the two pages that are the site rather than the work'),
    'docs/plan.md never states what content/about.md and content/contact.md are, so their fields are a guess',
  );
  assert.ok(
    PLAN.includes('A contact page may also carry `links.email` and `links.github`'),
    'docs/plan.md never names the ways a contact page offers, and a page cannot carry a field the plan has not stated',
  );
  const named = ['title', 'summary', 'links.email', 'links.github'];
  const pages = prosePages();
  assert.equal(pages.length, 2, 'the two prose pages section 5 names are not two files');
  for (const { file, path, text, fields } of pages) {
    for (const key of ['title', 'summary']) {
      assert.ok(
        fields.get(key) !== undefined && fields.get(key) !== '',
        `content/${file} carries no \`${key}:\`, and section 11 says the page carries it`,
      );
    }
    const route = PRIMARY.find((row) => row.path === path);
    assert.ok(route !== undefined, `src/render.js links no ${path}, so the page has no word to agree with`);
    assert.equal(
      fields.get('title'),
      route.label,
      `content/${file} is titled \`${fields.get('title')}\`, and the navigation prints \`${route.label}\` for ${path} - a heading and the link it leads from cannot disagree`,
    );
    assert.match(
      fields.get('summary'),
      /^[^.!?]+\.$/,
      `the summary in content/${file} is not one sentence ending in a period`,
    );
    assert.ok(
      fields.get('summary').length <= 120,
      `the summary in content/${file} is ${fields.get('summary').length} characters, and a line is at most 120`,
    );
    for (const key of fields.keys()) {
      assert.ok(
        named.includes(key),
        `content/${file} carries \`${key}:\`, and section 11 names no such field`,
      );
    }
    assert.notEqual(
      parseFrontMatter(text, { file: `content/${file}` }).body,
      '',
      `content/${file} is front matter and no body, so the page is a heading and nothing under it`,
    );
  }

  const contact = pages.find(({ file }) => file === 'contact.md');
  assert.ok(
    ['links.email', 'links.github'].some((key) => contact.fields.get(key) !== undefined),
    'content/contact.md carries neither way to get in touch, so /contact/ is a route with nothing behind it',
  );
});

