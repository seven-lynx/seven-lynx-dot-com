// `03-discovery/01`: the index search reads, built during the build. This file holds it - one entry per
// page, the four things section 12 indexes, the link `url()` builds, and the body as words - because an
// index that disagrees with the page it links to is a search that answers with the wrong sentence.
//
// Every fixture is a string handed to `src/frontmatter.js`, so what is proven here is the three modules
// joined: the parser, the renderer's two field readers, and the index. Nothing here reads `content/`,
// and the tree the build writes into is temporary and removed again.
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
import { renderGuideCard, renderProjectCard } from '../src/render.js';
import { plainText, searchIndex } from '../src/search.js';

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

/** One guide page, carrying the fields the guide card prints, minus the keys named in `drop`. */
function guide(slug, drop = [], body = `## Overview\n\n${slug} is a guide.`) {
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
  return parsed(page(Object.entries(fields), body), `content/guides/${slug}.md`);
}

/** The work the tests index: two projects, in the order a directory listing hands them over. */
const WORK = [project('calotype'), project('roam')];

/** The library they index beside: two guides, one of them the one this repository really holds. */
const LIBRARY = [guide('one-step-one-commit'), guide('read-a-log-first')];

/** Every `href` a string prints, in the order it prints them, so a link can be read out of a page. */
const links = (html) => [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);


test('the index carries one entry per page, the work first, in the order the build read them', () => {
  const { entries } = searchIndex({ projects: WORK, guides: LIBRARY });

  assert.deepEqual(
    entries.map(({ kind, title }) => `${kind}:${title}`),
    ['work:calotype', 'work:roam', 'guides:one-step-one-commit', 'guides:read-a-log-first'],
    'the index is not one entry per page in the order the build read them, so a result list would rank by an order nobody chose',
  );
  assert.deepEqual(
    entries[0],
    {
      kind: 'work',
      title: 'calotype',
      url: '/work/calotype/',
      summary: 'One sentence about calotype.',
      tags: ['cli', 'image-generation'],
      text: 'Overview calotype is one page.',
    },
    'an entry does not carry the four things section 12 indexes, the kind section 14 filters by, and the link the page prints',
  );
});

test('a page with no body is an entry with no text rather than a build that stops', () => {
  const { entries } = searchIndex({ projects: [project('roam', [], '')] });

  assert.equal(entries[0].text, '', 'a page with no body did not index as empty text');
  assert.equal(entries[0].title, 'roam', 'a page with no body lost its title, and the title is front matter');
});

test('every entry links where the card beside it links, so a result cannot answer at a path the page does not', () => {
  const { entries } = searchIndex({ projects: WORK, guides: LIBRARY, base: BASE });
  const cards = [
    ...WORK.map((work) => renderProjectCard(work, { base: BASE, heading: 2 })),
    ...LIBRARY.map((each) => renderGuideCard(each, { base: BASE, heading: 2 })),
  ];

  entries.forEach((entry, at) => {
    const [href] = links(cards[at]);
    assert.equal(entry.url, href, `the entry for ${entry.title} links ${entry.url} and its card links ${href}`);
  });
});

test("the index moves with the base, because every link in it is url()'s", () => {
  const { entries } = searchIndex({ projects: WORK, guides: LIBRARY, base: BASE });

  for (const { url } of entries) {
    assert.ok(url.startsWith(BASE), `${url} is written from the root, so the site answers at two paths`);
  }
  assert.equal(
    entries[0].url,
    '/seven-lynx-dot-com/work/calotype/',
    'the base is a flag on the build, and an entry that ignored it is a link that breaks on the first deploy',
  );

test("the text is the body's words with the markup gone, and a code block is not one of them", () => {
  const body = [
    '## Overview',
    '',
    'Roam *finds* the way, and a [link](https://example.test) is not words.',
    '',
    '- one',
    '- two',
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
  assert.ok(!/\s\s/.test(text), 'the text is double spaced, so a line break in the file reads as one in a result');
});

});


test('the build writes the index, reports it, and writes the same entries the module returns', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-search-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const files = {
    'content/site.md': page([
      ['title', '"seven-lynx"'],
      ['summary', '"Software and guides, presented equally well."'],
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
    'content/guides/one-step-one-commit.md': page(
      [
        ['title', '"one-step-one-commit"'],
        ['slug', '"one-step-one-commit"'],
        ['summary', '"One sentence about the guide."'],
        ['published', '"2026-12-04"'],
        ['featured', '"false"'],
        ['tags', '[workflow, git]'],
        ['reading_time', '"4"'],
        ['table_of_contents', '"false"'],
      ],
      '## Overview\n\none-step-one-commit is a guide.',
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
      projects: [parsed(files['content/projects/calotype.md'], 'content/projects/calotype.md')],
      guides: [parsed(files['content/guides/one-step-one-commit.md'], 'content/guides/one-step-one-commit.md')],
    }),
    'the file the build wrote is not the index the module returns, so the deployed index is a second answer',
  );

test('a page the index cannot read stops the build by file and key, in the words the renderer uses', () => {
  assert.throws(
    () => searchIndex({ guides: [guide('read-a-log-first', ['summary'])] }),
    {
      name: 'RenderError',
      message:
        /^content\/guides\/read-a-log-first\.md: carries no `summary:`, and the index has nothing to print under the name/,
    },
    'a guide with no summary was indexed with a blank in it instead of refused, and a result with no sentence is one a reader cannot choose by',
  );
  assert.throws(
    () => searchIndex({ projects: [{ fields: new Map() }] }),
    { name: 'RenderError', message: /carries no `file`/ },
    'a page with no file was indexed, so a refusal would name nothing a person can open',
  );
});

});
