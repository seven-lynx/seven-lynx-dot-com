// `02-pages/01`: every page is one shell. This file holds it - the header with the site's name and
// the four links section 5 names, the main, the footer with the identity and the pitch - because a
// page that prints and a page a keyboard cannot walk are the same page from the outside.
//
// It is the page suite the rest of `02-pages` appends to: `02-pages/02` puts the home page in it and
// `02-pages/03` the designed project page, so what is here is the shell and not one page's words.
//
// `url()` is proven here rather than in `test/render.test.js` because a link belongs to a page, and
// the one thing about a link a test can hold is what it points at: the base the site is served under
// is a flag on the build, so a path typed into a template is a link that works until the first deploy.
//
// Every fixture is a string handed to `src/frontmatter.js`, so this file proves the parser and the
// renderer joined. Nothing here reads `content/`.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { parseFrontMatter } from '../src/frontmatter.js';
import {
  PRIMARY,
  RenderError,
  renderFooter,
  renderHeader,
  renderPrimaryNav,
  renderProjectPage,
  url,
} from '../src/render.js';

/** The plan as one line: a sentence it states is wrapped where the page wraps, and this reads the words. */
const PLAN = readFileSync(new URL('../docs/plan.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');

/** Section 5's four links and the sentence that introduces them, up to the routes it suggests. */
const NAVIGATION = PLAN.slice(PLAN.indexOf('### Primary navigation'), PLAN.indexOf('### Suggested routes'));

/** The routes section 5 lists, as the tokens they are written as in its fenced block. */
const ROUTES = PLAN.slice(PLAN.indexOf('### Suggested routes'), PLAN.indexOf('## 6.'))
  .match(/```text(.*?)```/)[1]
  .split(/\s+/);

/** The path the site is served under until a `CNAME` names a domain. */
const BASE = '/seven-lynx-dot-com/';

/** The site's own page: the identity and the pitch, which the chrome prints and the footer restates. */
const SITE = {
  file: 'content/site.md',
  ...parseFrontMatter(
    ['---', 'title: seven-lynx', 'summary: Software and guides, presented equally well.', '---', ''].join('\n'),
    { file: 'content/site.md' },
  ),
};

/** One project page carrying every field the renderer prints, so a page is a whole page. */
const PROJECT = {
  file: 'content/projects/calotype.md',
  ...parseFrontMatter(
    [
      '---',
      'title: "calotype"',
      'slug: "calotype"',
      'summary: "Batch render local image models from prompt templates."',
      'status: "in-development"',
      'type: "cli"',
      'featured: "false"',
      'tags: [cli, image-generation]',
      '---',
      '',
      '## Overview',
      '',
      'calotype renders local image models in batches.',
      '',
    ].join('\n'),
    { file: 'content/projects/calotype.md' },
  ),
};

/** The page under test at the root, and the same page under the base a project page is served from. */
const PAGE = renderProjectPage(PROJECT, { site: SITE });
const SERVED = renderProjectPage(PROJECT, { site: SITE, base: BASE });

/** Every `href` the page carries, in the order it prints them. */
function links(html) {
  return [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
}

test('the four links are section 5s, in its order, and each route is one it lists', () => {
  assert.deepEqual(
    PRIMARY.map(({ label }) => label),
    ['Work', 'Guides', 'About', 'Contact'],
    'the navigation prints another set of links than section 5 names',
  );
  for (const { label, path } of PRIMARY) {
    assert.ok(
      NAVIGATION.includes(`**${label}**`),
      `the navigation prints **${label}**, and section 5 does not name it, so the header invented a route`,
    );
    assert.ok(ROUTES.includes(path), `the navigation links ${path}, and section 5 lists no such route`);
  }
});

test('a page is the three landmarks, in the order section 10 asks for', () => {
  const order = ['<header class="site-header">', '<main>', '</main>', '<footer class="site-footer">'];
  const positions = order.map((part) => PAGE.indexOf(part));
  for (const [index, part] of order.entries()) {
    assert.notEqual(positions[index], -1, `the page carries no ${part}, so a reader has no landmark there`);
  }
  assert.deepEqual(
    [...positions].sort((a, b) => a - b),
    positions,
    'the page prints its header, main and footer out of order, so the tab order is not the reading order',
  );
});

test('the header prints the site name as a link home, and the four links beside it', () => {
  assert.ok(PAGE.includes('<a class="site-name" href="/">seven-lynx</a>'), 'the site name is not a link to the root');
  assert.ok(
    PAGE.includes('<nav class="primary-nav" aria-label="Primary">'),
    'the navigation carries no label, so a screen reader announces a list with no name',
  );
  assert.ok(
    PAGE.includes('<ul><li><a href="/work/">Work</a></li><li><a href="/guides/">Guides</a></li>'),
    'the navigation is not one list in section 5s order',
  );
  assert.equal(
    renderHeader({ site: SITE }),
    renderHeader({ site: SITE, base: '/' }),
    'the root base changed the header, so the default is not the root',
  );
});

test('the footer carries the identity and the pitch, and no second navigation', () => {
  assert.ok(
    PAGE.includes(
      '<footer class="site-footer">\n<p class="site-name">seven-lynx</p>\n<p class="pitch">Software and guides, presented equally well.</p>\n</footer>',
    ),
    'the footer does not restate the two words content/site.md carries',
  );
  assert.ok(
    !renderFooter({ site: SITE }).includes('href='),
    'the footer links, and section 6 keeps the closing block short instead of a second navigation',
  );
});
test('url() joins the base and the path, and leaves a link that is not this sites alone', () => {
  assert.equal(url('/work/'), '/work/', 'the default base is the root the tree is built at');
  assert.equal(url('work/'), '/work/', 'a path written without its leading slash is still a path from the root');
  assert.equal(url('/'), '/', 'the root is one slash and not two');
  assert.equal(url('/work/', BASE), '/seven-lynx-dot-com/work/', 'the base is not carried into the link');
  assert.equal(url('/', BASE), BASE, 'the home link under a base is the base itself, trailing slash and all');
  assert.equal(url('/work/', 'seven-lynx-dot-com'), '/seven-lynx-dot-com/work/', 'a base typed without its slashes is a base');
  assert.equal(url('/work/', '/'), '/work/', 'a bare slash is the root, not a second segment');
  for (const external of ['https://github.com/seven-lynx', 'mailto:seven@example.com', '//cdn.example.com/x.js']) {
    assert.equal(url(external, BASE), external, `\`${external}\` is not this site's link, so the base must not reach it`);
  }
});

test('every link on the page is built under the base, and there are no others', () => {
  assert.deepEqual(
    links(SERVED),
    [`${BASE}`, `${BASE}work/`, `${BASE}guides/`, `${BASE}about/`, `${BASE}contact/`],
    'a link on the page is not built under the base, so it is a path that breaks on the first deploy',
  );
  assert.deepEqual(
    links(PAGE),
    ['/', '/work/', '/guides/', '/about/', '/contact/'],
    'at the root the same five links are written from `/`, and nothing else is printed',
  );
});

test('a site name that is markup is printed as text in the chrome too', () => {
  const fields = new Map(SITE.fields);
  fields.set('title', 'less < than & more');
  const header = renderHeader({ site: { ...SITE, fields } });
  assert.ok(
    header.includes('>less &lt; than &amp; more</a>'),
    'the site name is a field and not a tag, so a `<` in it is printed',
  );
  assert.ok(!header.includes('less < than'), 'the site name reached the page as markup');
});

test('the chrome refuses a page that is not there instead of printing a blank', () => {
  for (const [render, message] of [
    [renderHeader, 'renderHeader: no site page was passed (content/site.md), and the site name is what the header prints'],
    [renderFooter, 'renderFooter: no site page was passed (content/site.md), and the footer restates the identity'],
  ]) {
    assert.throws(() => render({}), { name: 'RenderError', message }, 'the chrome printed a shell with no identity in it');
  }
  assert.throws(
    () => renderHeader({ site: { file: 'content/site.md', fields: new Map() } }),
    { name: 'RenderError', message: 'content/site.md: carries no `title:`, and every page header prints the site name' },
    'a site page with no title is refused by the file and the key, which is the fix',
  );
  assert.equal(new RenderError('x').name, 'RenderError', 'the chrome refuses in the one error the build catches by name');
});

test('the navigation alone is the four links, so a page can print it without a header', () => {
  assert.equal(
    renderPrimaryNav({ base: BASE }),
    [
      '<nav class="primary-nav" aria-label="Primary">',
      `<ul><li><a href="${BASE}work/">Work</a></li><li><a href="${BASE}guides/">Guides</a></li><li><a href="${BASE}about/">About</a></li><li><a href="${BASE}contact/">Contact</a></li></ul>`,
      '</nav>',
    ].join('\n'),
    'the navigation is one list of four links, in order, and nothing else',
  );
});

