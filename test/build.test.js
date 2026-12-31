// `01-foundation/08`: the whole tree into `dist/`. This file holds it - one page per file in
// `content/projects/`, the printout, and the refusals - because a build that writes half a site
// looks exactly like a build that worked.
//
// Every tree here is built in a temporary directory and removed again, so the suite never depends on
// what is in `content/` or on `dist/` existing: `test/content.test.js` sweeps the real pages, and
// `node src/build.js` over them is the step's own by-hand evidence. The fixtures are pages the
// parser reads, not `Map`s written by hand, so what these tests prove is the three modules joined.
//
// The command is proven twice: `main` through its `log` seam, and `node src/build.js` spawned in a
// temporary root, because the documented command is `node src/build.js` and a seam is not the path a
// person runs.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { IMAGE_POLICY, VIDEO_POLICY, buildSite, main, parseArgs } from '../src/build.js';

/** The build as a person runs it, so the spawn below is the documented command and not a copy of it. */
const BUILD = fileURLToPath(new URL('../src/build.js', import.meta.url));

/**
 * The one line `main` prints when the build was told no origin: the three files it did not write and the
 * flag that would have made their addresses absolute. `03-discovery/04` decided that a build without a
 * host writes none of them, and this is the sentence that keeps the absence from being silent.
 */
const NO_ORIGIN =
  'sitemap.xml, feed.xml, robots.txt: not written, and --origin is the flag that makes their addresses absolute';

/** A path as the build reports it, so an expectation and an output are compared in one alphabet. */
const slash = (path) => path.split(sep).join('/');

/**
 * One page as the parser reads it: front matter, a blank line, the body. The fields are written the
 * way `content/projects/*.md` writes them - quoted scalars and one inline list - so a fixture that
 * parses here parses there.
 */
function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return `${lines.join('\n')}\n`;
}

/** The site's own page: the identity every page title carries beside its own name. */
const SITE = page([
  ['title', 'seven-lynx'],
  ['summary', 'Software and articles, presented equally well.'],
]);

/** One project page carrying every field the renderer prints, minus the keys named in `drop`. */
function project(slug, drop = [], featured = 'false') {
  const fields = {
    title: `"${slug}"`,
    slug: `"${slug}"`,
    summary: `"One sentence about ${slug}."`,
    status: '"in-development"',
    type: '"cli"',
    featured: `"${featured}"`,
    tags: '[cli, image-generation]',
    'links.repository': `"https://github.com/seven-lynx/${slug}"`,
  };
  for (const key of drop) delete fields[key];
  return page(Object.entries(fields), `## Overview\n\n${slug} is one page.`);
}

/** One article page, carrying the fields the home page's card and the article page print. */
function article(slug, drop = []) {
  const fields = {
    title: `"${slug}"`,
    slug: `"${slug}"`,
    summary: `"One sentence about ${slug}."`,
    published: '"2026-12-04"',
    featured: '"false"',
    tags: '[workflow, git]',
    reading_time: '"4"',
    table_of_contents: '"true"',
  };
  for (const key of drop) delete fields[key];
  return page(
    Object.entries(fields),
    `## Overview\n\n${slug} is an article.\n\n## Setup\n\nRun it.\n\n## Where it costs\n\nAn afternoon.`,
  );
}

/**
 * One of the two pages that are the site rather than the work: section 11's fields, and a body, so the
 * page has something to render under its title.
 */
function prose(title, summary, links = []) {
  return page(
    [
      ['title', `"${title}"`],
      ['summary', `"${summary}"`],
      ...links.map(([key, value]) => [key, `"${value}"`]),
    ],
    `## ${title}\n\nOne paragraph about ${title}.`,
  );
}

/** The about page's one line, which the home page's fourth part quotes, so a test can read both. */
const ABOUT_SUMMARY = 'One sentence about the person behind the work.';

/** The two pages `/about/` and `/contact/` are built from, and the contact page's one way to reach it. */
const ABOUT = prose('About', ABOUT_SUMMARY);
const CONTACT = prose('Contact', 'Email is the fastest way to reach me.', [
  ['links.email', 'mailto:seven@example.com'],
]);

/** A content tree in a temporary directory: `{ 'content/site.md': '...' }` and nothing else. */
function tree(files) {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-build-'));
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  return root;
}

/**
 * A temporary tree with the site page, the two prose pages, two projects one of them featured, and a
 * article - the smallest whole site, because every route the navigation links has to be a route the build
 * writes.
 */
function site(files = {}) {
  return tree({
    'content/site.md': SITE,
    'content/about.md': ABOUT,
    'content/contact.md': CONTACT,
    'content/projects/calotype.md': project('calotype', [], 'true'),
    'content/projects/roam.md': project('roam'),
    'content/articles/one-step-one-commit.md': article('one-step-one-commit'),
    ...files,
  });
}

test('the build writes the base it was built with, so a preview does not have to guess it', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  buildSite({ contentRoot, outRoot, base: '/seven-lynx-dot-com/' });
  assert.equal(
    readFileSync(join(outRoot, '.base'), 'utf8').trim(),
    '/seven-lynx-dot-com/',
    'a tree built for Pages records the path its links were written with',
  );

  const flat = site();
  t.after(() => rmSync(flat, { recursive: true, force: true }));
  buildSite({ contentRoot: join(flat, 'content'), outRoot: join(flat, 'dist') });
  assert.equal(
    readFileSync(join(flat, 'dist', '.base'), 'utf8').trim(),
    '/',
    'a tree built at the root records /, because that is the base it was built with',
  );
});

test('the tree becomes the home page, the Work index, the project pages, the Articles index, the articles, the two prose pages, the 404 and the search index', (t) => {
  const root = site({ 'content/projects/notes.txt': 'not a page, and not a slug\n' });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  const written = buildSite({ contentRoot, outRoot });

  assert.deepEqual(
    written,
    [
      slash(join(outRoot, '.base')),
      slash(join(outRoot, 'index.html')),
      slash(join(outRoot, 'work', 'index.html')),
      ...['calotype', 'roam'].map((slug) => slash(join(outRoot, 'work', slug, 'index.html'))),
      slash(join(outRoot, 'articles', 'index.html')),
      slash(join(outRoot, 'articles', 'one-step-one-commit', 'index.html')),
      slash(join(outRoot, 'about', 'index.html')),
      slash(join(outRoot, 'contact', 'index.html')),
      slash(join(outRoot, '404.html')),
      slash(join(outRoot, 'flagship', 'caustic', 'index.html')),
      slash(join(outRoot, 'flagship', 'caustic-2d', 'index.html')),
      slash(join(outRoot, 'search-index.json')),
      slash(join(outRoot, 'styles.css')),
      slash(join(outRoot, 'site.js')),
      slash(join(outRoot, 'query.js')),
      slash(join(outRoot, 'flagship', 'caustic.js')),
      slash(join(outRoot, 'flagship', 'caustic-2d.js')),
    ],
    'the build did not write the home page, the Work index, one file per project, the articles, the two prose pages, the 404, the search index, the sheet and the one script, or reported something else as written',
  );
  for (const file of written) {
    assert.ok(existsSync(file), `${file} was reported and is not there`);
  }
  assert.ok(
    written.every((file) => !file.includes('notes')),
    'a file that is not markdown became a page, so a stray file is published as work',
  );
});

test('the home page is written at the root, with the work ledger and the articles it read', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const outRoot = join(root, 'dist');
  buildSite({ contentRoot: join(root, 'content'), outRoot });
  const html = readFileSync(join(outRoot, 'index.html'), 'utf8');

  assert.match(html, /^<!doctype html>\n<html lang="en">\n/, 'the root file is not the document the renderer returns');
  assert.ok(
    html.includes('<title>seven-lynx</title>'),
    'the home page title is not the site name, or it says the site name twice',
  );
  assert.ok(
    html.includes('<h1 id="hero-title">seven-lynx</h1>'),
    'the home page has no hero, so the identity is only in the header',
  );
  assert.ok(html.includes('href="/work/calotype/"'), 'the featured project is not on the home page');
  assert.ok(html.includes('href="/work/roam/"'), 'the ledger does not list every project in the work index');
  assert.ok(html.includes('data-preview="calotype"'), 'the home work ledger carries no preview rows');
  assert.ok(html.includes('href="/articles/one-step-one-commit/"'), 'the article strip did not reach the page');
});

test('the Work index is written beside the home page, and lists every page in content/projects/', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const outRoot = join(root, 'dist');
  buildSite({ contentRoot: join(root, 'content'), outRoot });
  const html = readFileSync(join(outRoot, 'work', 'index.html'), 'utf8');

  assert.match(html, /^<!doctype html>\n<html lang="en">\n/, 'the index is not the document the renderer returns');
  assert.ok(
    html.includes('<title>Work - seven-lynx</title>'),
    'the index title does not name the page and the site name the build passes in',
  );
  assert.equal(
    [...html.matchAll(/<li class="work-entry">/g)].length,
    2,
    'the index does not list every page in content/projects/, so a visitor cannot reach the work from it',
  );
  assert.ok(html.includes('href="/work/roam/"'), 'the index lists one page of the work and not the other');
  assert.ok(html.includes('<header class="site-header">'), 'the index is not the shell every page is');
});

test('the Articles index and the article page are written, and the page carries its contents list', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const outRoot = join(root, 'dist');
  buildSite({ contentRoot: join(root, 'content'), outRoot });
  const index = readFileSync(join(outRoot, 'articles', 'index.html'), 'utf8');

  assert.ok(
    index.includes('<title>Articles - seven-lynx</title>'),
    'the Articles index title does not name the page and the site name the build passes in',
  );
  assert.ok(
    index.includes('href="/articles/one-step-one-commit/"'),
    'the index lists no page of content/articles/, so the navigation links a route with nothing under it',
  );

  const page = readFileSync(join(outRoot, 'articles', 'one-step-one-commit', 'index.html'), 'utf8');
  assert.ok(
    page.includes('<h2 id="overview">Overview</h2>'),
    'the article page does not print the body the file wrote, under the heading id its contents list links',
  );
  assert.ok(
    page.includes('<nav class="toc" aria-label="On this page">'),
    'the article page lost the contents list the file asks for with table_of_contents',
  );
  assert.match(page, /<\/html>\n$/, 'the file stops before the document does, so the page is cut');
});

test('the About page, the Contact page and the 404 are written under their routes, and the base reaches them', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const outRoot = join(root, 'dist');
  buildSite({ contentRoot: join(root, 'content'), outRoot, base: '/seven-lynx-dot-com/' });

  const about = readFileSync(join(outRoot, 'about', 'index.html'), 'utf8');
  assert.ok(about.includes('<title>About - seven-lynx</title>'), 'the About page is not the document the renderer returns');
  assert.ok(about.includes(ABOUT_SUMMARY), 'the About page does not print the line its file carries');
  assert.ok(
    about.includes('<h2 id="about">About</h2>'),
    'the body the file wrote was not rendered under the title, so /about/ is a heading and nothing else',
  );

  const contact = readFileSync(join(outRoot, 'contact', 'index.html'), 'utf8');
  assert.ok(
    contact.includes('<a class="link" href="mailto:seven@example.com">Email</a>'),
    'the Contact page lost the one way to get in touch its file carries, so the route is a dead end',
  );

  const missing = readFileSync(join(outRoot, '404.html'), 'utf8');
  assert.ok(missing.includes('<h1>Page not found</h1>'), 'the 404 is not a page a reader lands on and understands');
  assert.ok(
    missing.includes('<a class="action" href="/seven-lynx-dot-com/work/">Explore my work</a>'),
    'the 404 writes a link from the root, and a host serves it from the depth of the address that missed',
  );
  assert.ok(
    !missing.includes('href="/work/"'),
    'one link in the 404 is written from the root, so it depends on how deep the address that missed was',
  );

  const home = readFileSync(join(outRoot, 'index.html'), 'utf8');
  assert.ok(
    home.includes('href="/seven-lynx-dot-com/about/"'),
    'the home page does not link the About page beside the closing action, so section 6 has four of its five parts',
  );
});

test('the pictures under content/images are copied into dist/images, and a tree without them writes none', (t) => {
  const root = site({ 'content/images/preview.webp': 'a picture, as far as the build cares\n' });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  const written = buildSite({ contentRoot, outRoot });
  const picture = slash(join(outRoot, 'images', 'preview.webp'));

  assert.ok(
    written.includes(picture),
    'the picture a page names is not reported as written, so the figure on that page is a 404',
  );
  assert.equal(
    readFileSync(join(outRoot, 'images', 'preview.webp'), 'utf8'),
    'a picture, as far as the build cares\n',
    'the copy is not the file the tree carries',
  );

  const bare = site();
  t.after(() => rmSync(bare, { recursive: true, force: true }));
  const plain = buildSite({ contentRoot: join(bare, 'content'), outRoot: join(bare, 'dist') });
  assert.ok(
    !plain.some((file) => file.includes('images/')),
    'a tree with no content/images/ reported a picture it did not write',
  );
});

// `06-authoring/04`: `docs/authoring.md` states what a picture may be, and a policy with no check is a
// sentence. Both refusals run in the build's first pass, so a tree carrying a picture the build will
// not ship leaves `dist/` as it was rather than as half a site.

test('a picture of a format the policy does not name is refused before anything is written', (t) => {
  const root = site({ 'content/images/banner.gif': 'a picture, as far as the build cares\n' });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  assert.throws(
    () => buildSite({ contentRoot, outRoot }),
    {
      name: 'BuildError',
      message: `${slash(join(contentRoot, 'images', 'banner.gif'))}: is not a picture the policy allows (${IMAGE_POLICY.types.join(', ')}), and the build copies every file in ${slash(join(contentRoot, 'images'))}/`,
    },
    'a gif was copied into dist/images/ and the build said it worked',
  );
  assert.ok(!existsSync(join(outRoot, 'index.html')), 'a build that refused a picture had already written a page');
});

test('a picture over the ceiling is refused, and one exactly at it is copied', (t) => {
  const over = site({ 'content/images/hero.png': 'a'.repeat(IMAGE_POLICY.bytes + 1) });
  t.after(() => rmSync(over, { recursive: true, force: true }));

  const contentRoot = join(over, 'content');
  const outRoot = join(over, 'dist');
  assert.throws(
    () => buildSite({ contentRoot, outRoot }),
    {
      name: 'BuildError',
      message: `${slash(join(contentRoot, 'images', 'hero.png'))}: weighs ${IMAGE_POLICY.bytes + 1} bytes, and a picture over ${IMAGE_POLICY.bytes} (400 KiB) stops the build rather than shipping bytes nobody sees`,
    },
    'a picture over the ceiling shipped, so the ceiling is a sentence in a doc rather than a check',
  );
  assert.ok(!existsSync(join(outRoot, 'index.html')), 'a build that refused a picture had already written a page');

  const fit = site({ 'content/images/hero.png': 'a'.repeat(IMAGE_POLICY.bytes) });
  t.after(() => rmSync(fit, { recursive: true, force: true }));
  const written = buildSite({ contentRoot: join(fit, 'content'), outRoot: join(fit, 'dist') });
  assert.ok(
    written.includes(slash(join(fit, 'dist', 'images', 'hero.png'))),
    'a picture exactly at the ceiling was refused, and the ceiling is the most a file may weigh rather than the least it may not',
  );
});

test('the videos under content/video are copied into dist/video, and a tree without them writes none', (t) => {
  const root = site({ 'content/video/clip.mp4': 'a video, as far as the build cares\n' });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  const written = buildSite({ contentRoot, outRoot });
  const video = slash(join(outRoot, 'video', 'clip.mp4'));

  assert.ok(
    written.includes(video),
    'the video a page names is not reported as written, so the media element is a 404',
  );
  assert.equal(
    readFileSync(join(outRoot, 'video', 'clip.mp4'), 'utf8'),
    'a video, as far as the build cares\n',
    'the copy is not the file the tree carries',
  );

  const bare = site();
  t.after(() => rmSync(bare, { recursive: true, force: true }));
  const plain = buildSite({ contentRoot: join(bare, 'content'), outRoot: join(bare, 'dist') });
  assert.ok(
    !plain.some((file) => file.includes('video/')),
    'a tree with no content/video/ reported a video it did not write',
  );
});

test('a video of a format the policy does not name is refused before anything is written', (t) => {
  const root = site({ 'content/video/clip.ogg': 'a video, as far as the build cares\n' });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  assert.throws(
    () => buildSite({ contentRoot, outRoot }),
    {
      name: 'BuildError',
      message: `${slash(join(contentRoot, 'video', 'clip.ogg'))}: is not a video the policy allows (${VIDEO_POLICY.types.join(', ')}), and the build copies every file in ${slash(join(contentRoot, 'video'))}/`,
    },
    'an ogg video was copied into dist/video/ and the build said it worked',
  );
  assert.ok(!existsSync(join(outRoot, 'index.html')), 'a build that refused a video had already written a page');
});

test('a video over the ceiling is refused, and one exactly at it is copied', (t) => {
  const over = site({ 'content/video/clip.mp4': 'a'.repeat(VIDEO_POLICY.bytes + 1) });
  t.after(() => rmSync(over, { recursive: true, force: true }));

  const contentRoot = join(over, 'content');
  const outRoot = join(over, 'dist');
  assert.throws(
    () => buildSite({ contentRoot, outRoot }),
    {
      name: 'BuildError',
      message: `${slash(join(contentRoot, 'video', 'clip.mp4'))}: weighs ${VIDEO_POLICY.bytes + 1} bytes, and a video over ${VIDEO_POLICY.bytes} (400 KiB) stops the build rather than shipping bytes nobody sees`,
    },
    'a video over the ceiling shipped, so the ceiling is a sentence in a doc rather than a check',
  );
  assert.ok(!existsSync(join(outRoot, 'index.html')), 'a build that refused a video had already written a page');

  const fit = site({ 'content/video/clip.webm': 'a'.repeat(VIDEO_POLICY.bytes) });
  t.after(() => rmSync(fit, { recursive: true, force: true }));
  const written = buildSite({ contentRoot: join(fit, 'content'), outRoot: join(fit, 'dist') });
  assert.ok(
    written.includes(slash(join(fit, 'dist', 'video', 'clip.webm'))),
    'a video exactly at the ceiling was refused, and the ceiling is the most a file may weigh rather than the least it may not',
  );
});

test('an article body image and video build under the base, and the media they name is copied', (t) => {
  const body = [
    '## Overview',
    '',
    'Words.',
    '',
    '![The loop, drawn](images/diagram.webp)',
    '',
    '<video controls src="video/clip.mp4" poster="images/poster.webp" alt="The dog walking."></video>',
  ].join('\n');
  const root = site({
    'content/images/diagram.webp': 'diagram bytes\n',
    'content/images/poster.webp': 'poster bytes\n',
    'content/video/clip.mp4': 'video bytes\n',
    'content/articles/media.md': page(
      [
        ['title', '"Media article"'],
        ['slug', '"media"'],
        ['summary', '"One sentence about media."'],
        ['published', '"2026-12-04"'],
        ['featured', '"false"'],
        ['tags', '[media]'],
        ['reading_time', '"2"'],
        ['table_of_contents', '"false"'],
      ],
      body,
    ),
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  buildSite({ contentRoot, outRoot, base: '/seven-lynx-dot-com/' });
  const html = readFileSync(join(outRoot, 'articles', 'media', 'index.html'), 'utf8');
  assert.ok(
    html.includes('<img src="/seven-lynx-dot-com/images/diagram.webp" alt="The loop, drawn" width="1280" height="720" loading="lazy" decoding="async">'),
    'the body image in the built article did not move under --base',
  );
  assert.ok(
    html.includes('src="/seven-lynx-dot-com/video/clip.mp4"')
      && html.includes('poster="/seven-lynx-dot-com/images/poster.webp"'),
    'the body video in the built article did not move its src and poster under --base',
  );
  assert.ok(existsSync(join(outRoot, 'video', 'clip.mp4')), 'the page names a video the build did not copy');
  assert.ok(existsSync(join(outRoot, 'images', 'poster.webp')), 'the page names a poster the build did not copy');
});

test('a tree with nothing featured is refused before anything is written', (t) => {
  const root = tree({
    'content/site.md': SITE,
    'content/about.md': ABOUT,
    'content/contact.md': CONTACT,
    'content/projects/calotype.md': project('calotype'),
    'content/articles/one-step-one-commit.md': article('one-step-one-commit'),
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const outRoot = join(root, 'dist');
  assert.throws(
    () => buildSite({ contentRoot: join(root, 'content'), outRoot }),
    {
      name: 'RenderError',
      message: 'renderHomePage: no page in content/projects/ carries `featured: "true"`, and section 6 shows one to three of them',
    },
    'a tree with nothing featured built a strip with nothing in it, which is a blank where the work should be',
  );
  assert.ok(!existsSync(join(outRoot, 'index.html')), 'the home page was written by a build that refused it');
});

test('the file a page becomes is the document the renderer prints, with the site name in its title', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const outRoot = join(root, 'dist');
  buildSite({ contentRoot: join(root, 'content'), outRoot });
  const html = readFileSync(join(outRoot, 'work', 'calotype', 'index.html'), 'utf8');

  assert.match(html, /^<!doctype html>\n<html lang="en">\n/, 'the file is not the document the renderer returns');
  assert.ok(html.includes('<title>calotype - seven-lynx</title>'), 'the page title lost the site name the build passes in');
  assert.ok(
    html.includes('<h2 id="overview">Overview</h2>'),
    'the body was written unrendered, so the page prints its own markdown, or its first heading carries no id',
  );
  assert.ok(html.includes('<div class="body">'), 'the body the renderer wraps is missing from the file');
  assert.ok(html.includes('<header class="site-header">'), 'the shell the renderer prints did not reach the file');
  assert.ok(
    html.includes('<a class="site-name" href="/">seven-lynx</a>'),
    'the file carries no link home, and the build is what passes the base every link is written under',
  );
  assert.match(html, /<\/html>\n$/, 'the file stops before the document does, so the page is cut');
});

test('a page the renderer refuses stops the build before anything is written', (t) => {
  const root = site({ 'content/projects/zed.md': project('zed', ['summary']) });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  assert.throws(
    () => buildSite({ contentRoot, outRoot }),
    {
      name: 'RenderError',
      message: `${slash(join(contentRoot, 'projects', 'zed.md'))}: carries no \`summary:\`, and the ledger states no description`,
    },
    'a summary the page does not carry is a blank a reader sees, so the build stops here instead - the Work index renders every card before the pages, so the card is what refuses it',
  );
  assert.ok(
    !existsSync(join(outRoot, 'work')),
    'the pages before the broken one were written, so a failed build left a site that looks half done',
  );
});

test('a tree with no site page, or no work, is refused by the path that is missing', (t) => {
  const noSite = tree({ 'content/projects/calotype.md': project('calotype') });
  t.after(() => rmSync(noSite, { recursive: true, force: true }));
  assert.throws(
    () => buildSite({ contentRoot: join(noSite, 'content'), outRoot: join(noSite, 'dist') }),
    { name: 'BuildError', message: /site\.md: is not there, and no page title can carry the site name$/ },
    'a build with no content/site.md printed pages whose titles carry no site name',
  );

  const noWork = tree({ 'content/site.md': SITE, 'content/about.md': ABOUT, 'content/contact.md': CONTACT });
  t.after(() => rmSync(noWork, { recursive: true, force: true }));
  assert.throws(
    () => buildSite({ contentRoot: join(noWork, 'content'), outRoot: join(noWork, 'dist') }),
    { name: 'BuildError', message: /projects\/: is not there, and the build writes the pages live under it$/ },
    'a content tree with no projects/ built a site and said nothing, which reads as success',
  );

  const noArticles = tree({
    'content/site.md': SITE,
    'content/about.md': ABOUT,
    'content/contact.md': CONTACT,
    'content/projects/calotype.md': project('calotype', [], 'true'),
  });
  t.after(() => rmSync(noArticles, { recursive: true, force: true }));
  assert.throws(
    () => buildSite({ contentRoot: join(noArticles, 'content'), outRoot: join(noArticles, 'dist') }),
    { name: 'BuildError', message: /articles\/: is not there, and the build writes the pages live under it$/ },
    'a content tree with no articles/ built a site whose navigation links a route with nothing behind it',
  );
});

test('a tree with no about page or no contact page is refused by the file that is missing', (t) => {
  const noAbout = tree({
    'content/site.md': SITE,
    'content/contact.md': CONTACT,
    'content/projects/calotype.md': project('calotype', [], 'true'),
    'content/articles/one-step-one-commit.md': article('one-step-one-commit'),
  });
  t.after(() => rmSync(noAbout, { recursive: true, force: true }));
  const outRoot = join(noAbout, 'dist');
  assert.throws(
    () => buildSite({ contentRoot: join(noAbout, 'content'), outRoot }),
    { name: 'BuildError', message: /about\.md: is not there, and the navigation links its route on every page$/ },
    'a content tree with no about.md built a site whose About link is a 404 the design never planned',
  );
  assert.ok(!existsSync(outRoot), 'a build that refused the tree wrote half a site before it stopped');

  const noContact = tree({
    'content/site.md': SITE,
    'content/about.md': ABOUT,
    'content/projects/calotype.md': project('calotype', [], 'true'),
    'content/articles/one-step-one-commit.md': article('one-step-one-commit'),
  });
  t.after(() => rmSync(noContact, { recursive: true, force: true }));
  assert.throws(
    () => buildSite({ contentRoot: join(noContact, 'content'), outRoot: join(noContact, 'dist') }),
    { name: 'BuildError', message: /contact\.md: is not there, and the navigation links its route on every page$/ },
    'a content tree with no contact.md built a site whose Contact link is a 404',
  );
});

test('a second build over the same tree writes the same bytes', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  const first = buildSite({ contentRoot, outRoot }).map((file) => readFileSync(file, 'utf8'));
  const second = buildSite({ contentRoot, outRoot }).map((file) => readFileSync(file, 'utf8'));
  assert.deepEqual(second, first, 'the build is not reproducible, so a page depends on the run before it');
});

test('the command prints every file it wrote, and the count', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  const lines = [];
  const written = main({ contentRoot, outRoot, log: (line) => lines.push(line) });

  assert.deepEqual(
    lines,
    [NO_ORIGIN, ...written, `${written.length} files written to ${slash(outRoot)}`],
    'the printout is not the line naming --origin, then one line per file and then the count, and section 12 says the build prints what it wrote',
  );
});

test('node src/build.js writes the tree it is run in', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const stdout = execFileSync(process.execPath, [BUILD], { cwd: root, encoding: 'utf8' });
  assert.match(stdout, /^dist\/index\.html$/m, 'the command did not name the home page it wrote');
  assert.match(stdout, /^dist\/work\/calotype\/index\.html$/m, 'the command did not name the file it wrote');
  assert.match(stdout, /^18 files written to dist$/m, 'the command did not say how many files it wrote');
  assert.ok(
    existsSync(join(root, 'dist', 'work', 'roam', 'index.html')),
    'run from a tree, the command wrote nothing into it',
  );
});

test('node src/build.js exits 1 and names the page it could not print', (t) => {
  const root = site({ 'content/projects/roam.md': project('roam', ['title']) });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  let thrown;
  try {
    execFileSync(process.execPath, [BUILD], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
  } catch (error) {
    thrown = error;
  }
  assert.ok(thrown !== undefined, 'the command exited 0 after a page it cannot print, so a broken page ships');
  assert.equal(thrown.status, 1, 'the command failed with a status a CI job would read as something else');
  assert.match(
    String(thrown.stderr),
    /content\/projects\/roam\.md: carries no `title:`, and the ledger shows the name of the work/,
    'the refusal does not name the file and the key, which is the whole reason to refuse',
  );
});

test('parseArgs reads both forms of --base, and refuses the rest', () => {
  assert.deepEqual(
    parseArgs([]),
    { base: '/', origin: '' },
    'with no flag the site is built at the root, which is what dist/ is, and no origin is named',
  );
  assert.deepEqual(parseArgs(['--base', '/seven-lynx-dot-com/']), { base: '/seven-lynx-dot-com/', origin: '' });
  assert.deepEqual(parseArgs(['--base=/seven-lynx-dot-com/']), { base: '/seven-lynx-dot-com/', origin: '' });
  assert.throws(
    () => parseArgs(['--base']),
    { name: 'BuildError', message: /^--base: nothing follows it/ },
    'a flag with no value built the site at a path nobody typed',
  );
  assert.throws(
    () => parseArgs(['--base', '--out', 'x']),
    { name: 'BuildError', message: /^--base: nothing follows it/ },
    'a flag swallowed by the next flag is the same mistake as a flag with no value',
  );
  assert.throws(
    () => parseArgs(['--bsae', '/x/']),
    { name: 'BuildError', message: /^--bsae: is not an argument this command takes/ },
    'a misspelt flag was ignored, so the build wrote the wrong links and said it worked',
  );
});

test('parseArgs reads --origin in both forms, and refuses a value that is not one', () => {
  const ORIGIN = 'https://seven-lynx.github.io';
  assert.deepEqual(parseArgs(['--origin', ORIGIN]), { base: '/', origin: ORIGIN });
  assert.deepEqual(parseArgs([`--origin=${ORIGIN}`]), { base: '/', origin: ORIGIN });
  assert.deepEqual(
    parseArgs(['--base', '/seven-lynx-dot-com/', '--origin', ORIGIN]),
    { base: '/seven-lynx-dot-com/', origin: ORIGIN },
    'the two halves of the address did not arrive together',
  );
  assert.throws(
    () => parseArgs(['--origin']),
    { name: 'BuildError', message: /^--origin: nothing follows it/ },
    'a flag with no value let the build write a sitemap with no host in it',
  );
  for (const value of ['seven-lynx.github.io', 'https://seven-lynx.github.io/', 'https://seven-lynx.github.io/x/', 'ftp://x']) {
    assert.throws(
      () => parseArgs(['--origin', value]),
      { name: 'BuildError', message: /is not an origin, and the flag takes a scheme and a host with no path/ },
      `\`${value}\` was accepted as an origin, and a path belongs to --base`,
    );
  }
});

test('node src/build.js --base writes every link under the path the site is served from', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const stdout = execFileSync(process.execPath, [BUILD, '--base', '/seven-lynx-dot-com/'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.match(stdout, /^18 files written to dist$/m, 'the flag cost the command its printout');
  assert.match(stdout, /^dist\/\.base$/m, 'the base the tree was built with is written beside the pages');
  const html = readFileSync(join(root, 'dist', 'work', 'calotype', 'index.html'), 'utf8');
  assert.ok(
    html.includes('href="/seven-lynx-dot-com/work/"'),
    'the flag did not reach the links the page prints, so the page is served from the root it was not built for',
  );
  assert.ok(!html.includes('href="/work/"'), 'one link is written from the root, so the page answers at two paths');
});

test('node src/build.js --bsae exits 1 and names the flag it does not take', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  let thrown;
  try {
    execFileSync(process.execPath, [BUILD, '--bsae', '/x/'], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
  } catch (error) {
    thrown = error;
  }
  assert.ok(thrown !== undefined, 'the command exited 0 on a flag it does not take, so a typo ships the wrong links');
  assert.equal(thrown.status, 1, 'the command failed with a status a CI job would read as something else');
  assert.match(
    String(thrown.stderr),
    /build: --bsae: is not an argument this command takes/,
    'the refusal does not name the flag, so the fix is a guessing game',
  );
});
