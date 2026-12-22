// `03-discovery/01`: the index search reads, built during the build. This file holds it - one entry per
// page, the four things section 12 indexes, the link `url()` builds, and the body as words - because an
// index that disagrees with the page it links to is a search that answers with the wrong sentence.
//
// `03-discovery/02`: the field, the filter, the results and the empty state, which is the rest of the
// same decision. `src/query.js` holds the rule that decides which entries a query keeps and the wiring
// that shows the cards they name, so what is proved below is the rule against an index this file built,
// the wiring against a document with no browser underneath it, and the three renderers the Articles index
// prints - the field, the filter and the empty state. The Work index is proved to print none of them,
// because six cards are a list and that is the step's recorded decision rather than an omission.
//
// Every fixture is a string handed to `src/frontmatter.js`, so what is proven here is the modules
// joined: the parser, the renderer's two field readers, the index, and the script. Nothing here reads
// `content/`, and the tree the build writes into is temporary and removed again.
//
// `text` is taken from `marked`'s lexer rather than from a regular expression over the markdown, so the
// tests state what a reader meets: a heading contributes its words, a fenced block contributes none,
// and nothing arrives with `##` or `](` still in it.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import test from 'node:test';

import { buildSite } from '../src/build.js';
import { parseFrontMatter } from '../src/frontmatter.js';
import { findEntries, wire } from '../src/query.js';
import {
  renderEmptyState,
  renderFilterControls,
  renderArticleCard,
  renderArticlesPage,
  renderSearchInput,
  renderWorkPage,
} from '../src/render.js';
import { plainText, searchIndex, searchText } from '../src/search.js';

/** A path as the build reports it, so an expectation and an output are compared in one alphabet. */
const slash = (path) => path.split(sep).join('/');

/** The path the site is served under until a `CNAME` names a domain, which every link has to carry. */
const BASE = '/seven-lynx-dot-com/';

/**
 * One page as the parser reads it: front matter, a blank line, the body. The fields are written the way
 * `content/projects/*.md` writes them - quoted scalars and one inline list - so a fixture that parses
 * here parses there.
 */
function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return `${lines.join('\n')}\n`;
}

/** One parsed page, under the name a refusal will quote, so the message is the one the build prints. */
function parsed(text, file) {
  return { file, ...parseFrontMatter(text, { file }) };
}

/** One project page carrying every field the card prints, minus the keys named in `drop`. */
function project(slug, drop = [], body = `## Overview\n\n${slug} is one page.`) {
  const fields = {
    title: `"${slug}"`,
    slug: `"${slug}"`,
    summary: `"One sentence about ${slug}."`,
    status: '"in-development"',
    type: '"cli"',
    featured: '"false"',
    tags: '[cli, image-generation]',
    'links.repository': `"https://github.com/seven-lynx/${slug}"`,
  };
  for (const key of drop) delete fields[key];
  return parsed(page(Object.entries(fields), body), `content/projects/${slug}.md`);
}

/** One article page, carrying the fields the article card prints, minus the keys named in `drop`. */
function article(slug, drop = [], body = `## Overview\n\n${slug} is an article.`) {
  const fields = {
    title: `"${slug}"`,
    slug: `"${slug}"`,
    summary: `"One sentence about ${slug}."`,
    published: '"2026-12-04"',
    featured: '"false"',
    tags: '[workflow, git]',
    reading_time: '"4"',
    table_of_contents: '"false"',
  };
  for (const key of drop) delete fields[key];
  return parsed(page(Object.entries(fields), body), `content/articles/${slug}.md`);
}

/** The work the tests index: two projects, in the order a directory listing hands them over. */
const WORK = [project('calotype'), project('roam')];

/** The library they index beside: two articles, one of them the one this repository really holds. */
const LIBRARY = [article('one-step-one-commit'), article('read-a-log-first')];

/** Every `href` a string prints, in the order it prints them, so a link can be read out of a page. */
const links = (html) => [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);


test('the index carries one entry per article, in the order the build read them, and leaves the work out', () => {
  const { entries } = searchIndex({ projects: WORK, articles: LIBRARY });

  assert.deepEqual(
    entries.map(({ kind, title }) => `${kind}:${title}`),
    ['articles:one-step-one-commit', 'articles:read-a-log-first'],
    'the index is not one entry per article in the order the build read them, or it carries a page the Articles index cannot show',
  );
  assert.ok(
    entries.every(({ url }) => url.startsWith('/articles/')),
    'a work entry sits in the index while /articles/ prints article cards only, so no search can ever surface it',
  );
  assert.deepEqual(
    entries[0],
    {
      kind: 'articles',
      title: 'one-step-one-commit',
      url: '/articles/one-step-one-commit/',
      summary: 'One sentence about one-step-one-commit.',
      tags: ['workflow', 'git'],
      text: 'overview one step commit is an article',
    },
    'an entry does not carry the four things section 12 indexes, its kind, and the link the page prints',
  );
});

test('the index keeps each body word once as a lowercase token, because search reads tokens as a set', () => {
  assert.equal(
    searchText('## Overview\n\nSame word, SAME word; same-word and unique.'),
    'overview same word and unique',
    'the indexed text kept case, punctuation, order or a repeated token the matcher never reads',
  );
  assert.ok(
    searchText('a '.repeat(1000)).length < 10,
    'repeating one body word grew the index, and the matcher scores the best token once',
  );
});

test('a page with no body is an entry with no text rather than a build that stops', () => {
  const { entries } = searchIndex({ articles: [article('read-a-log-first', [], '')] });

  assert.equal(entries[0].text, '', 'a page with no body did not index as empty text');
  assert.equal(entries[0].title, 'read-a-log-first', 'a page with no body lost its title, and the title is front matter');
});

test('every entry links where the card beside it links, so a result cannot answer at a path the page does not', () => {
  const { entries } = searchIndex({ projects: WORK, articles: LIBRARY, base: BASE });
  const cards = LIBRARY.map((each) => renderArticleCard(each, { base: BASE, heading: 2 }));

  entries.forEach((entry, at) => {
    const [href] = links(cards[at]);
    assert.equal(entry.url, href, `the entry for ${entry.title} links ${entry.url} and its card links ${href}`);
  });
});

test("the index moves with the base, because every link in it is url()'s", () => {
  const { entries } = searchIndex({ projects: WORK, articles: LIBRARY, base: BASE });

  for (const { url } of entries) {
    assert.ok(url.startsWith(BASE), `${url} is written from the root, so the site answers at two paths`);
  }
  assert.equal(
    entries[0].url,
    '/seven-lynx-dot-com/articles/one-step-one-commit/',
    'the base is a flag on the build, and an entry that ignored it is a link that breaks on the first deploy',
  );
});

test("the text is the body's words with the markup gone, and a code block is not one of them", () => {
  const body = [
    '## Overview',
    '',
    'Roam *finds* the way, and a [link](https://example.test) is not words.',
    '',
    '- one',
    '- two',
    '',
    '<video controls src="video/clip.mp4" poster="images/poster.webp" aria-label="Clip words"></video>',
    '',
    '```js',
    'const a = 1;',
    '```',
    '',
    '| Key | Value |',
    '| --- | --- |',
    '| a | b |',
  ].join('\n');

  const text = plainText(body);

  assert.equal(
    text,
    "Overview Roam finds the way, and a link is not words. one two Key Value a b",
    "the text is not the body's words in reading order with the markup removed",
  );
  for (const markup of ['##', '](', '`', '|', '*']) {
    assert.ok(!text.includes(markup), `the text still carries ${markup}, so a result quotes markdown at a reader`);
  }
  assert.ok(
    !text.includes('const a'),
    'a fenced block was indexed, and a result that quotes a program is one a reader scrolls past',
  );
  assert.ok(
    !text.includes('clip.mp4') && !text.includes('Clip words'),
    'a body video block was indexed, and a result that quotes a video address or its fallback is not body prose',
  );
  assert.ok(!/\s\s/.test(text), 'the text is double spaced, so a line break in the file reads as one in a result');
});

test('the build writes the index, reports it, and writes the same entries the module returns', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-search-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const files = {
    'content/site.md': page([
      ['title', '"seven-lynx"'],
      ['summary', '"Software and articles, presented equally well."'],
    ]),
    'content/about.md': page(
      [
        ['title', '"About"'],
        ['summary', '"One sentence about the person behind the work."'],
      ],
      'One paragraph about me.',
    ),
    'content/contact.md': page(
      [
        ['title', '"Contact"'],
        ['summary', '"Email is the fastest way to reach me."'],
        ['links.email', '"mailto:seven@example.com"'],
      ],
      'One paragraph about reaching me.',
    ),
    'content/projects/calotype.md': page(
      [
        ['title', '"calotype"'],
        ['slug', '"calotype"'],
        ['summary', '"One sentence about calotype."'],
        ['status', '"in-development"'],
        ['type', '"cli"'],
        ['featured', '"true"'],
        ['tags', '[cli, image-generation]'],
      ],
      '## Overview\n\ncalotype is one page.',
    ),
    'content/articles/one-step-one-commit.md': page(
      [
        ['title', '"one-step-one-commit"'],
        ['slug', '"one-step-one-commit"'],
        ['summary', '"One sentence about the article."'],
        ['published', '"2026-12-04"'],
        ['featured', '"false"'],
        ['tags', '[workflow, git]'],
        ['reading_time', '"4"'],
        ['table_of_contents', '"false"'],
      ],
      '## Overview\n\none-step-one-commit is an article.',
    ),
  };
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }

  const outRoot = join(root, 'dist');
  const written = buildSite({ contentRoot: join(root, 'content'), outRoot });

  assert.ok(
    written.includes(slash(join(outRoot, 'search-index.json'))),
    'the build did not report the index it wrote, and section 12 says the command prints what it wrote',
  );
  const raw = readFileSync(join(outRoot, 'search-index.json'), 'utf8');
  assert.ok(raw.endsWith('\n'), 'the file does not end on a newline, so it is not a file a tool can append to');
  assert.deepEqual(
    JSON.parse(raw),
    searchIndex({
      articles: [parsed(files['content/articles/one-step-one-commit.md'], 'content/articles/one-step-one-commit.md')],
    }),
    'the file the build wrote is not the index the module returns, so the deployed index is a second answer',
  );
  assert.ok(
    written.includes(slash(join(outRoot, 'query.js'))),
    'the build did not write the one script, so the page that loads it links a file the site does not serve',
  );
  assert.equal(
    readFileSync(join(outRoot, 'query.js'), 'utf8'),
    SCRIPT,
    'the file the build wrote is not the script this repository holds, so a reader runs a search nothing tests',
  );
});

/** The site's own page, because both indexes carry its name in the title and its line in the head. */
const SITE = parsed(
  page([
    ['title', '"seven-lynx"'],
    ['summary', '"Software and articles, presented equally well."'],
  ]),
  'content/site.md',
);

/** The one script, read as the build reads it: the file a page loads and the file this repository holds. */
const SCRIPT = readFileSync(new URL('../src/query.js', import.meta.url), 'utf8');

/** The index over the article fixtures, which is what every rule below is asked about. */
const INDEX = searchIndex({ articles: LIBRARY }).entries;

/** Three hand-built entries for the scoring rules: a substring-only match, a body match and a title match. */
const SCORED = [
  {
    kind: 'articles',
    title: 'start anywhere',
    url: '/articles/start/',
    summary: 'One sentence.',
    tags: ['git'],
    text: 'part of the start',
  },
  {
    kind: 'articles',
    title: 'building',
    url: '/articles/building/',
    summary: 'An article about art.',
    tags: ['git'],
    text: 'Art in the body.',
  },
  {
    kind: 'articles',
    title: 'art of the build',
    url: '/articles/art/',
    summary: 'One sentence.',
    tags: ['git'],
    text: 'Words.',
  },
];

test('a query keeps the entries whose words it has, and case is not a decision a reader makes', () => {
  assert.deepEqual(
    findEntries(INDEX, { q: 'ONE-STEP-ONE-COMMIT' }).map(({ title }) => title),
    ['one-step-one-commit'],
    'a word in the title was not found in capitals, so a reader has to know how the file was written',
  );
  assert.deepEqual(
    findEntries(INDEX, { q: 'article' }).map(({ title }) => title),
    ['one-step-one-commit', 'read-a-log-first'],
    'a word from the body did not match, so the index carries text no search reads',
  );
  assert.deepEqual(
    findEntries(INDEX, { q: 'workflow' }).map(({ title }) => title),
    ['one-step-one-commit', 'read-a-log-first'],
    'a word in a tag did not match, and a tag is what section 8 calls a topic',
  );
  assert.deepEqual(
    findEntries(INDEX, { q: 'one-step read-a-log' }),
    [],
    'two words matched anything rather than both together, so a second word widened the search',
  );
  assert.deepEqual(findEntries(INDEX, { q: 'nothing here matches' }), [], 'a query with no match kept entries');
  assert.equal(findEntries(INDEX, {}).length, INDEX.length, 'an empty query dropped entries, and it narrows nothing');
});

test('a query matches words at the start, not substrings, and a title match ranks first', () => {
  const found = findEntries(SCORED, { q: 'art' });
  assert.deepEqual(
    found.map(({ title }) => title),
    ['art of the build', 'building'],
    '"art" matched "start"/"part" or ranked a weaker field ahead of the title match',
  );
  assert.ok(
    !found.some(({ title }) => title === 'start anywhere'),
    '"art" matched inside "start", so a word in another word is evidence it should not be',
  );
  const prefix = findEntries(
    [
      { title: 'body first', summary: '', tags: [], text: 'art', url: '/articles/body/' },
      { title: 'article of the build', summary: '', tags: [], text: 'words', url: '/articles/article/' },
    ],
    { q: 'art' },
  );
  assert.equal(
    prefix[0].title,
    'article of the build',
    'a title that starts with the word did not outrank an exact match in the body',
  );
});

test('the filter keeps the tag a reader chose, and the choice called All keeps everything', () => {
  assert.deepEqual(
    findEntries(INDEX, { tag: 'git' }).map(({ title }) => title),
    ['one-step-one-commit', 'read-a-log-first'],
    'the tag filter did not keep the articles that carry the tag',
  );
  assert.deepEqual(
    findEntries(INDEX, { tag: 'workflow' }).map(({ title }) => title),
    ['one-step-one-commit', 'read-a-log-first'],
    'the tag filter did not keep the articles that carry the tag',
  );
  assert.equal(findEntries(INDEX, { tag: '' }).length, INDEX.length, 'All filtered something, so the group has no way back');
  assert.deepEqual(findEntries(INDEX, { tag: 'no-such-tag' }), [], 'a tag nothing carries kept entries');
  assert.deepEqual(
    findEntries(INDEX, { q: 'one-step', tag: 'workflow' }).map(({ title }) => title),
    ['one-step-one-commit'],
    'the tag and the words did not narrow together, so one of the two controls is decoration',
  );
});

test('the field is a label bound to one input, and a placeholder is not a label', () => {
  const html = renderSearchInput({ label: 'Search the articles' });

  assert.ok(html.includes('<label for="search-field">Search the articles</label>'), 'the field has no label of its own');
  assert.ok(
    html.includes('<input type="search" id="search-field" data-field'),
    'the input does not carry the id the label names, so the two are not one control',
  );
  assert.ok(!html.includes('placeholder'), 'the field leans on a placeholder, which a reader erases by typing');
  assert.throws(
    () => renderSearchInput({}),
    { name: 'RenderError', message: /^renderSearchInput: no label was passed, and a field with no label/ },
    'a field with no label was rendered, and a screen reader reads it as nothing',
  );
});

test('the filter is one group of radios with a legend, and All is the one already chosen', () => {
  const html = renderFilterControls({ legend: 'Filter by tag', name: 'tag', options: ['git', 'workflow'] });

  assert.equal([...html.matchAll(/type="radio"/g)].length, 3, 'the group is not one radio per option plus All');
  assert.ok(html.includes('<legend>Filter by tag</legend>'), 'the group has no legend, so a reader cannot say what it is');
  assert.ok(
    html.includes('<input type="radio" name="tag" value="" data-tag checked>'),
    'All is not the choice the page arrives with, so a reader with a script sees cards and no selection',
  );
  assert.equal([...html.matchAll(/ checked/g)].length, 1, 'two radios arrive checked, and one group has one answer');
  for (const tag of ['git', 'workflow']) {
    assert.ok(html.includes(`value="${tag}"`), `the filter offers no choice for the tag ${tag}`);
  }
  assert.throws(
    () => renderFilterControls({ legend: 'Filter by tag', name: 'tag', options: [] }),
    { name: 'RenderError', message: /^renderFilterControls: no option was passed/ },
    'a filter with nothing to choose between was rendered as an empty group',
  );
  assert.throws(
    () => renderFilterControls({ name: 'tag', options: ['git'] }),
    { name: 'RenderError', message: /^renderFilterControls: no legend was passed/ },
    'a group of radios with no name was rendered, and a screen reader cannot describe it',
  );
});

test('the empty state is hidden until the script shows it, and its one link goes back to the listing', () => {
  const html = renderEmptyState({ base: BASE });

  assert.ok(html.includes('data-empty'), 'the script has nothing to look for, so the sentence can never be shown');
  assert.ok(html.includes(' hidden'), 'the empty state arrives visible, and a reader with results is told there are none');
  assert.ok(html.includes(`href="${BASE}articles/"`), 'the way back is not built by url(), so it breaks on a project page');
  assert.equal([...html.matchAll(/<a\b/g)].length, 1, 'the empty state offers more than one way back');
});

test('a page the index cannot read stops the build by file and key, in the words the renderer uses', () => {
  assert.throws(
    () => searchIndex({ articles: [article('read-a-log-first', ['summary'])] }),
    {
      name: 'RenderError',
      message:
        /^content\/articles\/read-a-log-first\.md: carries no `summary:`, and the index has nothing to print under the name/,
    },
    'an article with no summary was indexed with a blank in it instead of refused, and a result with no sentence is one a reader cannot choose by',
  );
  assert.throws(
    () => searchIndex({ articles: [{ fields: new Map() }] }),
    { name: 'RenderError', message: /carries no `file`/ },
    'a page with no file was indexed, so a refusal would name nothing a person can open',
  );
});

test('the Articles index prints the field, the filter, the count, the empty state and the one script', () => {
  const html = renderArticlesPage({ site: SITE, articles: LIBRARY, base: BASE });

  assert.ok(
    html.includes(`data-index="${BASE}search-index.json"`),
    'the control does not name the index it reads, so the script would have to guess the base the site is served under',
  );
  assert.ok(html.includes('<label for="articles-search">Search the articles</label>'), 'the listing prints no field of its own');
  assert.ok(html.includes('<legend>Filter by tag</legend>'), 'the listing prints no filter over the tags it already shows');
  assert.ok(
    html.includes('aria-live="polite"'),
    'the count is not announced, so a keyboard reader who filters is told nothing changed',
  );
  assert.equal(
    [...html.matchAll(/data-url="/g)].length,
    LIBRARY.length,
    'a card carries no data-url, so the script has no way to match it and it can never be hidden',
  );
  assert.equal(
    [...html.matchAll(/value="[^"]*"/g)].length,
    3,
    'the filter offers a word no article carries, so a reader can choose a tag with nothing behind it',
  );
  assert.ok(html.includes('data-empty'), 'the page prints no empty state for the script to reveal');
  assert.ok(
    html.includes(`<script type="module" src="${BASE}query.js"></script>`),
    'the script is not loaded, or not under the base, so the field is a control that answers nothing',
  );
});

test('the Work index prints its filter chips and loads the shared shell script', () => {
  const html = renderWorkPage({ site: SITE, projects: WORK });

  assert.equal([...html.matchAll(/class="filter-chip"/g)].length, 5, 'the Work index does not print its five filter chips');
  assert.ok(html.includes('aria-pressed="true"'), 'no filter chip carries its pressed state');
  assert.ok(html.includes('data-work-count'), 'the Work index prints no live count');
  assert.ok(
    html.includes('<script type="module" src="/site.js"></script>'),
    'the Work index does not load the shared shell script every page carries',
  );
});

/** One element as `wire` reads it: the properties it sets, and the one listener it registers. */
function control(overrides = {}) {
  const handlers = new Map();
  return {
    textContent: '',
    hidden: false,
    value: '',
    checked: false,
    dataset: {},
    addEventListener(type, handler) {
      handlers.set(type, handler);
    },
    fire(type) {
      handlers.get(type)?.();
    },
    ...overrides,
  };
}

/** A document as `wire` asks for one: five named elements, and no browser underneath them. */
function fakeDocument({ index, cards = [], choices = [] }) {
  const field = control();
  const count = control();
  const total = control();
  const empty = control({ hidden: true });
  const page = {
    dataset: { index },
    querySelector: (selector) => (selector === '[data-field]' ? field : null),
    querySelectorAll: (selector) => (selector === '[data-tag]' ? choices : []),
  };
  const single = { '[data-search]': page, '[data-count]': count, '[data-total]': total, '[data-empty]': empty };
  return {
    page,
    field,
    count,
    total,
    empty,
    querySelector: (selector) => single[selector] ?? null,
    querySelectorAll: (selector) => (selector === '[data-url]' ? cards : []),
  };
}

test('the script keeps the card a match names, counts what is left, and reveals the empty state only when nothing matches', async () => {
  const cards = [
    control({ dataset: { url: '/articles/one-step-one-commit/' } }),
    control({ dataset: { url: '/articles/read-a-log-first/' } }),
  ];
  const all = control({ value: '', checked: true });
  const workflow = control({ value: 'workflow' });
  const document = fakeDocument({ index: '/search-index.json', cards, choices: [all, workflow] });

  const kept = await wire({
    document,
    load: async (href) => {
      assert.equal(href, '/search-index.json', 'the script asked for a path the page never printed');
      return { entries: searchIndex({ articles: LIBRARY }).entries };
    },
  });

  assert.equal(kept.length, 2, 'the page arrived with matches and the script kept none of them');
  assert.deepEqual(cards.map(({ hidden }) => hidden), [false, false], 'a card was hidden before a reader typed anything');
  assert.equal(document.total.textContent, '2', 'the total is not the number of cards the page printed');
  assert.equal(document.empty.hidden, true, 'the empty state was shown over a list that has results in it');
  assert.equal(document.page.dataset.ready, '', 'the block is not marked ready, so the controls stay hidden');

  document.field.value = 'one-step';
  document.field.fire('input');
  assert.deepEqual(cards.map(({ hidden }) => hidden), [false, true], 'typing did not narrow the cards to the match');
  assert.equal(document.count.textContent, '1', 'the count still says every card, so a reader is told the wrong number');

  document.field.value = 'no article says this';
  document.field.fire('input');
  assert.deepEqual(cards.map(({ hidden }) => hidden), [true, true], 'a query with no match left cards on the page');
  assert.equal(document.empty.hidden, false, 'nothing matched and the page never offered the way back');

  all.checked = false;
  workflow.checked = true;
  document.field.value = '';
  workflow.fire('change');
  assert.deepEqual(cards.map(({ hidden }) => hidden), [false, false], 'the tag filter did not bring the articles back');
  assert.equal(document.empty.hidden, true, 'the empty state stayed up over a filter that matched again');
});

test('the script wires nothing on a page with no controls, and refuses a call it cannot work from', async () => {
  const bare = { querySelector: () => null, querySelectorAll: () => [] };

  assert.equal(await wire({ document: bare, load: async () => ({}) }), null, 'a page with no control was wired anyway');
  await assert.rejects(wire({}), TypeError, 'a call with no document was accepted, so a broken page fails silently');
});

test('the script puts a title match first when it narrows the cards, and drops a substring-only start', async () => {
  const children = [];
  const parent = {
    appendChild(node) {
      const at = children.indexOf(node);
      if (at !== -1) children.splice(at, 1);
      children.push(node);
    },
  };
  const card = (url) => {
    const node = control({ dataset: { url }, parentNode: parent });
    children.push(node);
    return node;
  };
  const building = card('/articles/building/');
  const art = card('/articles/art/');
  const start = card('/articles/start/');
  const all = control({ value: '', checked: true });
  const document = fakeDocument({ index: '/search-index.json', cards: [building, art, start], choices: [all] });

  await wire({ document, load: async () => ({ entries: SCORED }) });
  document.field.value = 'art';
  document.field.fire('input');

  assert.equal(start.hidden, true, '"art" matched inside "start" and left the card on the page');
  assert.equal(document.count.textContent, '2', 'the count is not the two matches the ranking kept');
  assert.deepEqual(
    children.filter((node) => !node.hidden).map((node) => node.dataset.url),
    ['/articles/art/', '/articles/building/'],
    'the visible cards are not in score order, so the title match is not first',
  );
});
