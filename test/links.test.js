// `04-publishing/03`: every internal link in `dist/` resolves to a file in `dist/`. This file is what
// "resolves" means, and it reads the tree a build wrote rather than the templates that wrote it: an `href`
// a reader can follow, a `src` a browser fetches, the one `data-index` the search is fetched from, and the
// three files a crawler reads. A template can build a link and a tree still not hold the file.
//
// Every gate here is one that can be seen red: `06` and `07` in this file hand a `dist/` a link that names
// nothing, one that names the root when the site is served under a base, and a fragment that lands on no
// `id`, and the check names each in one of its four reasons. The clean trees are the fixture the build
// wrote at the root, under `--base` and with `--origin`, so the same page is proved three addresses deep.
//
// The tree is temporary and removed again, and it holds one of every page type the build writes - a
// project whose `links.download` is an internal path, so a `links.*` value the renderer passes through
// `url()` is a link the check sees, and an article with a contents list, so the headings' ids are fragments a
// reader lands on.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildSite } from '../src/build.js';
import { LinkError, REASONS, attributesIn, checkLinks, locate, main, parseArgs } from '../src/links.js';

/** The command as a person runs it, so the spawns below are the documented command and not a copy of it. */
const LINKS = fileURLToPath(new URL('../src/links.js', import.meta.url));

/** The base the deployed tree is built under, and the host it is built for. */
const BASE = '/seven-lynx-dot-com/';
const ORIGIN = 'https://seven-lynx.github.io';

/** A path as the check reports it, so an expectation and an output are compared in one alphabet. */
const slash = (path) => path.split(sep).join('/');

/** One page as the parser reads it: front matter, a blank line, the body. */
function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return `${lines.join('\n')}\n`;
}

/** The article's body: three sections, so its contents list is one a reader can use and its ids are real. */
const ARTICLE_BODY = ['## Overview', 'The loop, and why each part of it exists.', '## A step is four lines', 'Words.', '## The commit is the record', 'Words.'];

/** One whole site in a temporary directory: every page type the build writes, and one picture. */
function tree() {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-links-'));
  const content = join(root, 'content');
  const files = {
    'site.md': page([
      ['title', 'seven-lynx'],
      ['summary', 'Software and articles, presented equally well.'],
    ]),
    'about.md': page([['title', 'About'], ['summary', 'One line about the person.']], '## Background\n\nWords.'),
    'contact.md': page(
      [['title', 'Contact'], ['summary', 'One line about reaching out.'], ['links.email', '"mailto:a@example.com"']],
      '## Write\n\nWords.',
    ),
    'projects/calotype.md': page(
      [
        ['title', '"calotype"'],
        ['slug', '"calotype"'],
        ['summary', '"One sentence about calotype."'],
        ['published', '"2026-12-22"'],
        ['status', '"in-development"'],
        ['type', '"cli"'],
        ['featured', '"true"'],
        ['tags', '[cli, tooling]'],
        ['links.repository', '"https://github.com/seven-lynx/calotype"'],
        ['links.download', '"/articles/one-step-one-commit/"'],
        ['images.1.path', '"images/preview.png"'],
        ['images.1.alt', '"The calotype window, with one edition rendering."'],
      ],
      '## Overview\n\ncalotype is one page.\n\n## What it does\n\nWords.\n\n## How to try it\n\nWords.',
    ),
    'articles/one-step-one-commit.md': page(
      [
        ['title', '"One step, one commit"'],
        ['slug', '"one-step-one-commit"'],
        ['summary', '"One sentence about the loop."'],
        ['published', '"2026-12-04"'],
        ['featured', '"false"'],
        ['tags', '[workflow, git]'],
        ['reading_time', '"4"'],
        ['table_of_contents', '"true"'],
      ],
      [
        ...ARTICLE_BODY,
        '![A preview diagram](images/preview.png)',
        '<video controls src="video/clip.mp4" poster="images/preview.png" aria-label="A short clip."></video>',
      ].join('\n\n'),
    ),
  };
  for (const [name, text] of Object.entries(files)) {
    const path = join(content, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  mkdirSync(join(content, 'images'), { recursive: true });
  writeFileSync(join(content, 'images', 'preview.png'), Buffer.from('not really a png, and never decoded here'));
  mkdirSync(join(content, 'video'), { recursive: true });
  writeFileSync(join(content, 'video', 'clip.mp4'), Buffer.from('not really an mp4, and never decoded here'));
  return root;
}

/** The tree the build wrote, from the fixture above, under the base and the origin the case is about. */
function built(t, { base = '/', origin = '' } = {}) {
  const root = tree();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const out = join(root, 'dist');
  buildSite({ contentRoot: join(root, 'content'), outRoot: out, base, origin });
  return out;
}

/** A `dist/` a person broke on purpose: the pages a check needs, and nothing else in the tree. */
function broken(t, pages) {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-links-broken-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(pages)) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return root;
}

test('every internal link in the tree a build wrote resolves, at the root', (t) => {
  const out = built(t);
  const { tree: at, files, links, broken: found } = checkLinks({ root: out });
  assert.deepEqual(found, [], `the build wrote a link that names nothing: ${JSON.stringify(found[0])}`);
  assert.ok(files >= 8, `the check read ${files} page(s), and the fixture has every page type the build writes`);
  assert.ok(links > 0, 'the check counted no internal link at all, so a clean tree proves nothing');
  assert.ok(at.endsWith('/dist'), `${at} is not the tree the check was given`);
});

test('the same links resolve under the base the site is served from', (t) => {
  const out = built(t, { base: BASE });
  const { files, links, broken: found } = checkLinks({ root: out, base: BASE });
  assert.deepEqual(found, [], `the tree built under ${BASE} carries a link that names nothing`);
  assert.ok(files >= 8 && links > 0, 'the deployed tree was read, and counted nothing');
});

test('the addresses the crawler files name resolve once the origin is stripped', (t) => {
  const out = built(t, { base: BASE, origin: ORIGIN });
  const plain = checkLinks({ root: out, base: BASE });
  const hosted = checkLinks({ root: out, base: BASE, origin: ORIGIN });
  assert.deepEqual(hosted.broken, [], `an address the build wrote for ${ORIGIN} names a page the tree has not got`);
  assert.ok(
    hosted.links > plain.links,
    `the rooted check counted ${plain.links} link(s) and the hosted one ${hosted.links}, so the crawler files were not read`,
  );
});

test('a link written for the root is caught in a tree served under a base', (t) => {
  const out = built(t);
  const { broken: found } = checkLinks({ root: out, base: BASE });
  assert.ok(found.length > 0, `every link in a tree built at the root resolved under ${BASE}, so this check is not looking`);
  assert.equal(
    found[0].why,
    REASONS.outside,
    `${found[0].href} was reported as ${found[0].why} rather than a path written for the root`,
  );
});

test('a deployed tree checked against the wrong base is named, page by page', (t) => {
  const out = built(t, { base: BASE });
  const { broken: found } = checkLinks({ root: out, base: BASE, origin: ORIGIN });
  assert.deepEqual(found, [], 'the tree names the base it was built under, so nothing should break');
  const wrong = checkLinks({ root: out, base: '/elsewhere/' });
  assert.ok(wrong.broken.length > 0, 'a tree built under one base was reported clean when checked under another');
  assert.equal(wrong.broken[0].why, REASONS.outside, `the first break reads ${JSON.stringify(wrong.broken[0])}`);
});

test('a link to a page the tree has not got is named with the page that prints it', (t) => {
  const out = broken(t, {
    'index.html': '<!doctype html>\n<a href="/work/missing/">Missing</a>\n<a href="https://example.com/">Elsewhere</a>\n',
  });
  const { links, broken: found } = checkLinks({ root: out });
  assert.equal(links, 1, 'the external address was counted as this site\'s link');
  assert.deepEqual(found, [{ from: 'index.html', href: '/work/missing/', why: REASONS.missing }]);
});

test('a fragment naming no id on the page it lands on is caught, and one that does is not', (t) => {
  const out = broken(t, {
    'index.html': '<!doctype html>\n<a href="#main">Skip</a>\n<a href="#gone">Gone</a>\n<main id="main"></main>\n',
    'work/calotype/index.html': '<!doctype html>\n<a href="/#main">Home</a>\n<a href="/work/calotype/#nowhere">Here</a>\n',
  });
  const { broken: found } = checkLinks({ root: out });
  assert.deepEqual(
    found.map(({ from, why }) => ({ from, why })),
    [
      { from: 'index.html', why: REASONS.fragment },
      { from: 'work/calotype/index.html', why: REASONS.fragment },
    ],
    `the check reported ${JSON.stringify(found)} rather than the two fragments that land on nothing`,
  );
  assert.equal(found[0].href, '#gone', `the skip link to #main was refused, and \`<main id="main">\` is on the page`);
});

test('a picture or a script the build did not copy is a link that names nothing', (t) => {
  const out = broken(t, {
    'index.html': '<!doctype html>\n<img src="/images/preview.png" alt="A window.">\n<script type="module" src="/query.js"></script>\n',
    'index.html.md': 'not a page, and not one the check reads',
  });
  const { broken: found } = checkLinks({ root: out });
  assert.deepEqual(
    found.map(({ href, why }) => ({ href, why })),
    [
      { href: '/images/preview.png', why: REASONS.missing },
      { href: '/query.js', why: REASONS.missing },
    ],
    `the two attributes a browser fetches a file through were reported as ${JSON.stringify(found)}`,
  );
});

test('the search index a page fetches with data-index is a link like any other', (t) => {
  const out = broken(t, {
    'articles/index.html': '<!doctype html>\n<div data-search data-index="/search-index.json"></div>\n',
  });
  const { broken: found } = checkLinks({ root: out });
  assert.deepEqual(found.map(({ href, why }) => ({ href, why })), [{ href: '/search-index.json', why: REASONS.missing }]);
});

test('a video src or poster the build did not copy is a link that names nothing', (t) => {
  const out = broken(t, {
    'index.html': '<!doctype html>\n<video controls src="/video/missing.mp4" poster="/images/missing.webp"></video>\n',
  });
  const { broken: found } = checkLinks({ root: out });
  assert.deepEqual(
    found.map(({ href, why }) => ({ href, why })),
    [
      { href: '/video/missing.mp4', why: REASONS.missing },
      { href: '/images/missing.webp', why: REASONS.missing },
    ],
    `the video attributes a browser fetches were reported as ${JSON.stringify(found)}`,
  );
});

test('a tree that is not there, or holds no page, is refused rather than reported clean', (t) => {
  const empty = broken(t, { 'styles.css': 'body { color: white; }' });
  assert.throws(() => checkLinks({ root: join(empty, 'dist') }), LinkError);
  assert.throws(() => checkLinks({ root: empty }), /holds no page/);
});

test('locate resolves a path, a route, a fragment and an origin, and refuses the rest', () => {
  assert.deepEqual(locate('/work/'), { path: '/work/', fragment: '' }, 'a root path is the path it names');
  assert.deepEqual(locate('/'), { path: '/', fragment: '' });
  assert.deepEqual(
    locate('/seven-lynx-dot-com/work/', { base: BASE }),
    { path: '/work/', fragment: '' },
    'a link under the base was not read from the base',
  );
  assert.deepEqual(locate('/work/', { base: BASE }), { refused: REASONS.outside }, 'a path written for the root was accepted');
  assert.deepEqual(locate('#main', { from: '/work/' }), { path: '/work/', fragment: 'main' });
  assert.deepEqual(
    locate('../../articles/', { from: '/work/calotype/' }),
    { path: '/articles/', fragment: '' },
    'a relative link did not resolve against the page it is on',
  );
  assert.deepEqual(locate('https://example.com/x'), { external: true });
  assert.deepEqual(locate('mailto:a@example.com'), { external: true });
  assert.deepEqual(locate('//example.com/x'), { external: true });
  assert.deepEqual(
    locate(`${ORIGIN}${BASE}work/`, { base: BASE, origin: ORIGIN }),
    { path: '/work/', fragment: '' },
    'this site\'s own absolute address was left to somebody else',
  );
  assert.deepEqual(locate('/work/../../package.json'), { refused: REASONS.path });
  assert.deepEqual(locate('/%2e%2e/package.json'), { refused: REASONS.path });
});

test('attributesIn reads the four attributes a browser follows, and nothing else', () => {
  const html = [
    '<link rel="canonical" href="/work/">',
    '<img src="/images/preview.png" alt="A window.">',
    '<video controls src="/video/clip.mp4" poster="/images/poster.webp"></video>',
    '<div data-search data-index="/search-index.json"></div>',
    '<a data-href="/not-a-link/">Two attributes that are not one</a>',
    '<a href="/x/?a=1&amp;b=2">Query</a>',
  ].join('\n');
  assert.deepEqual(attributesIn(html), [
    '/work/',
    '/images/preview.png',
    '/video/clip.mp4',
    '/images/poster.webp',
    '/search-index.json',
    '/x/?a=1&b=2',
  ]);
});

test('parseArgs takes the three flags, in both spellings, and refuses one it does not have', () => {
  assert.deepEqual(parseArgs([]), { root: 'dist', base: '/', origin: '' });
  assert.deepEqual(parseArgs(['--root', 'out', '--base', BASE, '--origin', ORIGIN]), { root: 'out', base: BASE, origin: ORIGIN });
  assert.deepEqual(parseArgs([`--root=out`, `--base=${BASE}`]), { root: 'out', base: BASE, origin: '' });
  assert.throws(() => parseArgs(['--bsae', BASE]), /is not an argument this command takes/);
  assert.throws(() => parseArgs(['--base']), /nothing follows it/);
  assert.throws(() => parseArgs(['--base', ORIGIN]), /is not a path/);
  assert.throws(() => parseArgs(['--origin', 'seven-lynx.github.io']), /is not an origin/);
  assert.throws(() => parseArgs(['--origin', `${ORIGIN}/seven-lynx-dot-com/`]), /is not an origin/);
});

test('the command prints one line per break, then the count', (t) => {
  const lines = [];
  const clean = built(t);
  assert.deepEqual(main({ root: clean, log: (line) => lines.push(line) }), []);
  assert.match(
    lines.at(-1),
    /^\d+ pages in .*\/dist\/, \d+ internal links checked: none broken$/,
    `the command printed ${lines.at(-1)} rather than the count a person reads`,
  );

  const log = [];
  const out = broken(t, { 'index.html': '<!doctype html>\n<a href="/work/missing/">Missing</a>\n' });
  const found = main({ root: out, log: (line) => log.push(line) });
  assert.equal(found.length, 1, `the command found ${found.length} break(s) in a tree with one`);
  assert.equal(log.length, 2, `the command printed ${log.length} line(s) for one break and a count`);
  assert.equal(log[0], 'index.html: /work/missing/ [no file in the tree]', `the break reads ${log[0]}`);
  assert.match(log.at(-1), /1 internal link checked: 1 broken$/, `the count line reads ${log.at(-1)}`);
});

test('node src/links.js exits 0 on a tree that holds its links, and 1 on one that does not', (t) => {
  const run = (args) => execFileSync(process.execPath, [LINKS, ...args], { encoding: 'utf8', stdio: 'pipe', timeout: 30000 });
  const clean = built(t);
  assert.match(run(['--root', clean]), /internal links checked: none broken/, 'the documented command reported a break in a clean tree');

  const out = broken(t, { 'index.html': '<!doctype html>\n<a href="/work/missing/">Missing</a>\n' });
  assert.throws(
    () => run(['--root', out]),
    (error) => error.status === 1 && /index\.html: \/work\/missing\/ \[no file in the tree\]/.test(error.stdout),
    'a tree with a dangling link exited 0, so the command is not a gate',
  );
  assert.throws(() => run(['--root', join(out, 'dist')]), (error) => error.status === 1 && /is not there/.test(error.stderr));
});
