// `02-pages/01`: every page is one shell. This file holds it - the header with the site's name and
// the four links section 5 names, the main, the footer with the identity and the pitch - because a
// page that prints and a page a keyboard cannot walk are the same page from the outside.
//
// It is the page suite the rest of `02-pages` appends to: `02-pages/02` put the home page in it and
// `02-pages/03`-`05` the pages still owed, so the shell and the home page are here and the rest is
// one step away.
//
// `url()` is proven here rather than in `test/render.test.js` because a link belongs to a page, and
// the one thing about a link a test can hold is what it points at: the base the site is served under
// is a flag on the build, so a path typed into a template is a link that works until the first deploy.
//
// Every fixture is a string handed to `src/frontmatter.js`, so this file proves the parser and the
// renderer joined. Nothing here reads `content/`.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { parseFrontMatter } from '../src/frontmatter.js';
import {
  PRIMARY,
  RenderError,
  renderAboutPage,
  renderAboutPreview,
  renderContactPage,
  renderFooter,
  renderArticleCard,
  renderArticlePage,
  renderArticlesPage,
  renderHeader,
  renderHero,
  renderHomePage,
  renderImageFigure,
  renderNotFound,
  renderPrimaryNav,
  renderProjectCard,
  renderProjectPage,
  renderRelatedContent,
  renderSeries,
  renderStatusBadge,
  renderTableOfContents,
  renderTagList,
  renderWorkPage,
  url,
} from '../src/render.js';
import { FLAGSHIP } from '../src/flagship.js';

/** The plan as one line: a sentence it states is wrapped where the page wraps, and this reads the words. */
const PLAN_URL = new URL('../docs/plan.md', import.meta.url);
const PLAN_PRESENT = existsSync(PLAN_URL);
const PLAN = PLAN_PRESENT ? readFileSync(PLAN_URL, 'utf8').replace(/\s+/g, ' ') : '';
const SKIP = PLAN_PRESENT ? false : 'docs/plan.md is local-only and not present in this checkout';

/** Section 5's four links and the sentence that introduces them, up to the routes it suggests. */
const NAVIGATION = PLAN_PRESENT
  ? PLAN.slice(PLAN.indexOf('### Primary navigation'), PLAN.indexOf('### Suggested routes'))
  : '';

/** The routes section 5 lists, as the tokens they are written as in its fenced block. */
const ROUTES = PLAN_PRESENT
  ? PLAN.slice(PLAN.indexOf('### Suggested routes'), PLAN.indexOf('## 6.'))
      .match(/```text(.*?)```/)[1]
      .split(/\s+/)
  : [];

/** The path the site is served under until a `CNAME` names a domain. */
const BASE = '/seven-lynx-dot-com/';

/**
 * The two pages that are the site rather than the work (`02-pages/05`). They are fixtures like every
 * page here - a string handed to the parser - and they sit beside `SITE` because the home page quotes
 * the about page's summary in section 6's fourth part.
 */
const ABOUT = {
  file: 'content/about.md',
  ...parseFrontMatter(
    [
      '---',
      'title: "About"',
      'summary: "I build small, self-hosted tools and write down what it took to make them work."',
      '---',
      '',
      '## What I build',
      '',
      'Tools I want to use and cannot buy.',
      '',
      '## How I work',
      '',
      'Plain markdown and one pinned dependency.',
      '',
    ].join('\n'),
    { file: 'content/about.md' },
  ),
};

/** The contact page, carrying both ways section 11 names, so a page with one can be told from it. */
const CONTACT = {
  file: 'content/contact.md',
  ...parseFrontMatter(
    [
      '---',
      'title: "Contact"',
      'summary: "Email is the fastest way to reach me; GitHub is where the work and its issues are."',
      'links.email: "mailto:seven@example.com"',
      'links.github: "https://github.com/seven-lynx"',
      '---',
      '',
      '## Email',
      '',
      'Write to the address above.',
      '',
    ].join('\n'),
    { file: 'content/contact.md' },
  ),
};

/** The site's own page: the identity and the pitch, which the chrome prints and the footer restates. */
const SITE = {
  file: 'content/site.md',
  ...parseFrontMatter(
    ['---', 'title: seven-lynx', 'summary: Software and articles, presented equally well.', '---', ''].join('\n'),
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
  return [...html.matchAll(/\shref="([^"]*)"/g)].map((match) => match[1]);
}

test('the four links are section 5s, in its order, and each route is one it lists', { skip: SKIP }, () => {
  assert.deepEqual(
    PRIMARY.map(({ label }) => label),
    ['Work', 'Articles', 'About', 'Contact'],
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
  const order = ['<header class="site-header">', '<main id="main">', '</main>', '<footer class="site-footer">'];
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
    PAGE.includes('<ul><li><a href="/work/" aria-current="true">Work</a></li><li><a href="/articles/">Articles</a></li>'),
    'the navigation is not one list in section 5s order, or the section a project page belongs to is not the one link marked',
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
      '<footer class="site-footer">\n<p class="site-name">seven-lynx</p>\n<p class="pitch">Software and articles, presented equally well.</p>\n</footer>',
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
    [`${BASE}styles.css`, '#main', `${BASE}`, `${BASE}work/`, `${BASE}articles/`, `${BASE}about/`, `${BASE}contact/`, '#overview'],
    'a link on the page is not built under the base, so it is a path that breaks on the first deploy',
  );
  assert.deepEqual(
    links(PAGE),
    ['/styles.css', '#main', '/', '/work/', '/articles/', '/about/', '/contact/', '#overview'],
    'at the root the sheet, the skip link and the same five links are written from `/`, and nothing else is printed',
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
      `<ul><li><a href="${BASE}work/">Work</a></li><li><a href="${BASE}articles/">Articles</a></li><li><a href="${BASE}about/">About</a></li><li><a href="${BASE}contact/">Contact</a></li></ul>`,
      '</nav>',
    ].join('\n'),
    'the navigation is one list of four links, in order, and nothing else',
  );
});

// The home page (`02-pages/02`). Section 6 is the design and this is where the page it describes is
// held: the hero with its two actions, the strip of one to three featured projects, the articles the
// page selects, and one closing action. Every fixture is a string handed to `src/frontmatter.js`, so
// a card held here is the card the build prints.

/** One project page, with the fields its card prints and `overrides` winning over the defaults. */
function projectPage(slug, overrides = {}) {
  const fields = {
    title: `"${slug}"`,
    slug: `"${slug}"`,
    summary: `"One sentence about ${slug}."`,
    status: '"in-development"',
    type: '"cli"',
    featured: '"false"',
    tags: '[cli, image-generation]',
    ...overrides,
  };
  const file = `content/projects/${slug}.md`;
  return { file, ...parseFrontMatter(frontMatter(fields), { file }) };
}

/**
 * The body an article fixture carries: section 8's shape, an overview and two sections after it, so a
 * contents list has more than one entry to be a list of.
 */
const ARTICLE_BODY = '## Overview\n\nOne sentence about the article.\n\n## Setup\n\nRun it.\n\n## Where it costs\n\nAn afternoon.\n';

/** One article page, with the fields its card and its page print and `overrides` winning over the defaults. */
function articlePage(slug, overrides = {}, body = ARTICLE_BODY) {
  const fields = {
    title: `"${slug}"`,
    slug: `"${slug}"`,
    summary: `"One sentence about ${slug}."`,
    published: '"2026-12-04"',
    featured: '"false"',
    tags: '[workflow, git]',
    reading_time: '"4"',
    table_of_contents: '"true"',
    ...overrides,
  };
  const file = `content/articles/${slug}.md`;
  return { file, ...parseFrontMatter(`${frontMatter(fields)}${body}`, { file }) };
}

/** Those fields as the block a page writes: the fence, one `key: value` per line, the closing fence. */
function frontMatter(fields) {
  return ['---', ...Object.entries(fields).map(([key, value]) => `${key}: ${value}`), '---', ''].join('\n');
}

/** Three projects, two of them featured, so a strip can be told from a list of all the work. */
const HOUNDMIND = projectPage('houndmind', {
  title: '"HoundMind"',
  status: '"released"',
  type: '"application"',
  accent: '"ochre"',
  version: '"1.0.0"',
  stack: '[Node.js, SQLite]',
  platforms: '[Windows, Linux]',
  featured: '"true"',
});
const ROAM = projectPage('roam', { accent: '"cobalt"', version: '"0.1.0"' });
const SKYHOOK = projectPage('skyhook', {
  title: '"Skyhook"',
  status: '"released"',
  type: '"application"',
  accent: '"plum"',
  version: '"0.6.1"',
  featured: '"true"',
});

/** Two articles, the older one featured, so the two halves of the selection rule can be told apart. */
const OLDER = articlePage('one-step-one-commit', {
  title: '"One step, one commit"',
  published: '"2026-11-02"',
  featured: '"true"',
});
const NEWER = articlePage('a-article-that-is-newer', { title: '"An article that is newer"', published: '"2026-12-04"' });

/** The home page at the root, and the same page under the path a deployed site is served from. */
const HOME = renderHomePage({ site: SITE, projects: [HOUNDMIND, ROAM, SKYHOOK], articles: [NEWER, OLDER], about: ABOUT });
const HOME_SERVED = renderHomePage({
  site: SITE,
  projects: [HOUNDMIND, ROAM, SKYHOOK],
  articles: [NEWER, OLDER],
  about: ABOUT,
  base: BASE,
});

test('the home bench prints the Night Shift index, plate and specimen readout', { skip: SKIP }, () => {
  assert.ok(HOME.includes('<body class="ns-page">'), 'the home body is not the Night Shift page');
  assert.ok(HOME.includes('<main id="main" class="ns-home">'), 'the home main is not the scoped home stage');
  assert.ok(HOME.includes('<div class="ns-scan" aria-hidden="true"></div>'), 'the stage has no scan line');
  assert.ok(HOME.includes('<h1 id="hero-title">seven-lynx</h1>'), 'the home has no h1 naming the site');
  assert.ok(
    HOME.includes('<p class="pitch ns-pitch">Software and articles, presented equally well.</p>'),
    'the home does not state the pitch content/site.md carries',
  );
  assert.equal([...HOME.matchAll(/<h1\b/g)].length, 1, 'the page prints two h1s, so its outline has two tops');
  assert.equal([...HOME.matchAll(/data-ns-row/g)].length, 3, 'the bench does not list every project it was handed');
  const rows = [
    ['houndmind', 'HoundMind', '01', 'released', '1.0.0'],
    ['roam', 'roam', '02', 'in-development', '0.1.0'],
    ['skyhook', 'Skyhook', '03', 'released', '0.6.1'],
  ];
  for (const [slug, title, number, status, version] of rows) {
    assert.ok(
      HOME.includes(`class="ns-row" href="/work/${slug}/" data-ns-row data-preview="${slug}"`),
      `the index row for ${slug} is not one normal link`,
    );
    assert.ok(HOME.includes(`data-ns-number="${number}" data-ns-title="${title}"`), `the ${slug} row carries no hover data`);
    assert.ok(HOME.includes(`<span class="ns-num" aria-hidden="true">${number}</span>`), `the ${slug} row prints no number`);
    assert.ok(HOME.includes(`<span class="ns-name">${title}</span>`), `the ${slug} row prints no title`);
    assert.ok(HOME.includes(`data-ns-status="${status}"`), `the ${slug} row carries no status`);
    assert.ok(HOME.includes(`data-ns-version="${version}"`), `the ${slug} row carries no version`);
  }
  assert.ok(
    HOME.indexOf('data-preview="houndmind"') < HOME.indexOf('data-preview="roam"') &&
      HOME.indexOf('data-preview="roam"') < HOME.indexOf('data-preview="skyhook"'),
    'the bench re-sorted the work, so its order is not the one the build read',
  );
  assert.equal([...HOME.matchAll(/aria-current="true"/g)].length, 1, 'more than one row claims the current selection');
  assert.ok(
    HOME.includes('data-ns-plate-link href="/work/houndmind/" aria-label="Open HoundMind"'),
    'the plate does not link the selected first project',
  );
  assert.ok(HOME.includes('<span data-ns-plate-number>01</span>'), 'the plate prints no serial number');
  assert.ok(HOME.includes('data-ns-plate-status data-status="released">released</span>'), 'the plate prints no state');
  assert.ok(HOME.includes('data-ns-plate-version>1.0.0</span>'), 'the plate prints no version');
  assert.ok(HOME.includes('data-ns-plate-type>application</span>'), 'the plate prints no type');
  assert.ok(
    HOME.includes('<span class="ns-plate-initial" data-ns-plate-initial>H</span>'),
    'a project without a picture has no initial fallback on the plate',
  );
  assert.ok(HOME.includes('<span class="ns-ghost" data-ns-ghost aria-hidden="true">HOUNDMIND</span>'), 'the ghost word is not the first project');
  assert.ok(
    HOME.includes('<h2 id="ns-readout-title" class="ns-readout-title" data-ns-readout-title>HoundMind</h2>'),
    'the readout title is not the first project',
  );
  assert.ok(HOME.includes('data-ns-readout-index>01 / 03</span>'), 'the readout carries no specimen index');
  assert.ok(HOME.includes('data-ns-readout-summary>One sentence about houndmind.</p>'), 'the readout carries no summary');
  assert.ok(HOME.includes('data-ns-readout-state data-status="released">released</dd>'), 'the readout carries no state');
  assert.ok(HOME.includes('data-ns-readout-version>1.0.0</dd>'), 'the readout carries no version');
  assert.ok(HOME.includes('data-ns-readout-stack>Node.js / SQLite</dd>'), 'the readout carries no stack');
  assert.ok(HOME.includes('data-ns-readout-platforms>Windows / Linux</dd>'), 'the readout carries no platforms');
  assert.ok(HOME.includes('data-ns-open-link href="/work/houndmind/"'), 'the readout does not link the open dossier');
  assert.ok(!HOME.includes('home-ledger') && !HOME.includes('article-strip'), 'the retired home ledger still prints');
  assert.ok(!HOME.includes('signal-map'), 'the home still prints the Signal Map');
});

test('the selected plate uses a real hero image, or its initial when the project has none', () => {
  const imaged = projectPage('imaged', {
    title: '"Imaged"',
    featured: '"true"',
    'images.1.path': '"images/imaged/hero.webp"',
    'images.1.alt': '"A picture of the first project."',
  });
  const home = renderHomePage({ site: SITE, projects: [imaged], about: ABOUT });
  assert.ok(
    home.includes('<img class="ns-plate-img" data-ns-plate-img src="/images/imaged/hero.webp" alt="" width="1200" height="675" decoding="async" aria-hidden="true">'),
    'a project with a hero picture does not print it as the plate',
  );
  assert.ok(
    home.includes('<span class="ns-plate-initial" data-ns-plate-initial hidden>I</span>'),
    'the initial fallback is visible beside a real hero image',
  );
  assert.ok(
    HOME.includes('<img class="ns-plate-img" data-ns-plate-img alt="" width="1200" height="675" decoding="async" aria-hidden="true" hidden>'),
    'a project without a picture does not hide the empty plate image',
  );
});

test('the complete fallback list keeps every project readable with no script', () => {
  assert.ok(HOME.includes('<details class="ns-all" data-ns-all>'), 'the home prints no complete fallback list');
  assert.ok(HOME.includes('<summary>All work <span>03 projects</span></summary>'), 'the fallback carries no truthful count');
  for (const [slug, title] of [['houndmind', 'HoundMind'], ['roam', 'roam'], ['skyhook', 'Skyhook']]) {
    assert.ok(HOME.includes(`<a class="ns-all-name" href="/work/${slug}/">${title}</a>`), `the fallback does not link ${slug}`);
  }
  assert.ok(HOME.includes('<p class="ns-all-summary">One sentence about houndmind.</p>'), 'the fallback prints no summary');
  assert.ok(HOME.includes('<p class="ns-all-meta">application / Node.js / SQLite / Windows / Linux</p>'), 'the fallback prints no type, stack or platforms');
  assert.ok(HOME.includes('<p class="ns-all-meta">cli / - / -</p>'), 'a project without stack or platforms has no fallback row');
});

test('the ticker prints real counts and the newest field note', () => {
  assert.ok(HOME.includes('<span><b>03</b> projects</span>'), 'the ticker does not print the project count');
  assert.ok(HOME.includes('<span><b>02</b> released</span>'), 'the ticker does not print the released count');
  assert.ok(HOME.includes('<span><b>01</b> in development</span>'), 'the ticker does not print the in-development count');
  assert.ok(HOME.includes('<span><b>02</b> field notes</span>'), 'the ticker does not print the article count');
  assert.ok(
    HOME.includes('Latest note <a href="/articles/a-article-that-is-newer/">An article that is newer</a>'),
    'the ticker does not link the newest field note',
  );
  const noArticles = renderHomePage({ site: SITE, projects: [HOUNDMIND], about: ABOUT });
  assert.ok(noArticles.includes('<span><b>00</b> field notes</span>'), 'a site with no articles prints another count');
  assert.ok(!noArticles.includes('Latest note'), 'the ticker links a note that does not exist');
});

test('a site with no article prints no articles block, and still ends on its one next step', () => {
  const home = renderHomePage({ site: SITE, projects: [HOUNDMIND], about: ABOUT });
  assert.ok(
    !home.includes('Selected articles'),
    'the block is printed with nothing in it, which is an empty box a reader scrolls past',
  );
  assert.ok(
    home.includes('<a class="action" href="/contact/">Get in touch</a>'),
    'the page ends without the one next step section 6 asks for',
  );
});

test('the home page is the three landmarks, and its headings nest', () => {
  assert.match(HOME, /^<!doctype html>\n<html lang="en">\n/, 'the page does not open on its doctype and language');
  assert.ok(HOME.includes('<title>seven-lynx</title>'), 'the title says the site name twice, or says something else');
  assert.ok(
    HOME.includes('<meta name="description" content="Software and articles, presented equally well.">'),
    'the head carries no description, so a search result prints the URL instead',
  );
  const order = ['<header class="site-header">', '<main id="main" class="ns-home">', '</main>', '<footer class="site-footer">'];
  const positions = order.map((part) => HOME.indexOf(part));
  assert.ok(!positions.includes(-1), 'a landmark is missing, so the home page is not the shell every page is');
  assert.deepEqual(
    [...positions].sort((a, b) => a - b),
    positions,
    'the page prints its header, main and footer out of order, so the tab order is not the reading order',
  );
  const headings = ['<h1 id="hero-title">', '<h2 id="ns-readout-title"', '<h2 id="about-title">'].map(
    (marker) => HOME.indexOf(marker),
  );
  assert.ok(!headings.includes(-1), 'the home outline is missing a section heading');
  assert.deepEqual([...headings].sort((a, b) => a - b), headings, 'the home headings print out of outline order');
});

test('every link on the home page is built under the base', () => {
  assert.deepEqual(
    links(HOME_SERVED),
    [
      `${BASE}styles.css`,
      '#main',
      BASE,
      `${BASE}work/`,
      `${BASE}articles/`,
      `${BASE}about/`,
      `${BASE}contact/`,
      `${BASE}work/houndmind/`,
      `${BASE}work/roam/`,
      `${BASE}work/skyhook/`,
      `${BASE}work/houndmind/`,
      `${BASE}work/houndmind/`,
      `${BASE}articles/a-article-that-is-newer/`,
      `${BASE}work/houndmind/`,
      `${BASE}work/roam/`,
      `${BASE}work/skyhook/`,
      `${BASE}about/`,
      `${BASE}contact/`,
    ],
    'a link on the home page is not built by url(), so it is a path that breaks on the first deploy',
  );
  assert.deepEqual(
    links(HOME),
    [
      '/styles.css',
      '#main',
      '/',
      '/work/',
      '/articles/',
      '/about/',
      '/contact/',
      '/work/houndmind/',
      '/work/roam/',
      '/work/skyhook/',
      '/work/houndmind/',
      '/work/houndmind/',
      '/articles/a-article-that-is-newer/',
      '/work/houndmind/',
      '/work/roam/',
      '/work/skyhook/',
      '/about/',
      '/contact/',
    ],
    'at the root the same links are written from `/`, and nothing else is printed',
  );
});

test('a card prints a title that is markup as text', () => {
  const home = renderHomePage({
    site: SITE,
    projects: [projectPage('x', { title: '"<script>alert(1)</script>"', featured: '"true"' })],
    about: ABOUT,
  });
  assert.ok(
    home.includes('<span class="ns-name">&lt;script&gt;alert(1)&lt;/script&gt;</span>'),
    'a field is text, so a `<` in it is printed and not parsed',
  );
  assert.ok(!home.includes('<script>alert(1)</script>'), 'a project title reached the page as markup');
});

/** The refusal a card earns, as the words it is refused in: a card with a blank in it is the defect. */
function cardRefusal(render, page) {
  try {
    render(page);
  } catch (error) {
    if (error instanceof RenderError) return error.message;
    throw error;
  }
  return assert.fail('the card rendered, and this renderer prints no blank where a word should be');
}

test('the home page and its cards refuse what they cannot print', () => {
  assert.throws(
    () => renderHomePage({ site: SITE, projects: [ROAM], about: ABOUT }),
    {
      name: 'RenderError',
      message:
        'renderHomePage: no page in content/projects/ carries `featured: "true"`, and section 6 shows one to three of them',
    },
    'a tree with nothing featured printed a strip with nothing in it',
  );
  assert.throws(
    () => renderHomePage({ site: SITE, projects: [HOUNDMIND] }),
    {
      name: 'RenderError',
      message: 'renderHomePage: no about page was passed (content/about.md), and section 6 ends on a preview of it',
    },
    'a tree with no about page printed four of section 6s five parts and said nothing',
  );
  assert.throws(
    () => renderHomePage({ projects: [HOUNDMIND] }),
    {
      name: 'RenderError',
      message: 'renderHomePage: no site page was passed (content/site.md), and the home page prints the identity',
    },
  );
  assert.throws(
    () => renderHero({}),
    {
      name: 'RenderError',
      message: 'renderHero: no site page was passed (content/site.md), and the hero prints the identity and the pitch',
    },
  );
  for (const [render, message] of [
    [renderProjectCard, 'renderProjectCard: the project page carries no `file`, and a refusal has to say where to fix it'],
    [renderArticleCard, 'renderArticleCard: the article page carries no `file`, and a refusal has to say where to fix it'],
  ]) {
    assert.throws(() => render({}), { name: 'RenderError', message }, 'a card refused without saying where to fix it');
  }

  const noSlug = projectPage('x', { featured: '"true"' });
  noSlug.fields.delete('slug');
  assert.equal(
    cardRefusal(renderProjectCard, noSlug),
    'content/projects/x.md: carries no `slug:`, and the card links to the page by it',
    'a card that cannot link its page stopped without naming the key that is missing',
  );

  const noDate = articlePage('x');
  noDate.fields.delete('published');
  assert.equal(
    cardRefusal(renderArticleCard, noDate),
    'content/articles/x.md: carries no `published:`, and the card says when the article was published',
  );
});

// The Work index, and the page's pictures and links (`02-pages/03`). Section 7 is the design: one
// listing a visitor scans without opening a card, and a project page that carries what to look at and
// where to go next. The fixtures above are reused, so the index held here is the one the build writes,
// and every picture is a front matter pair rather than an `img` written into a test.

/** The refusal a page earns, as the words it is refused in: a page with a blank in it is the defect. */
function pageRefusal(render, page) {
  try {
    render(page, { site: SITE });
  } catch (error) {
    if (error instanceof RenderError) return error.message;
    throw error;
  }
  return assert.fail('the page rendered, and this renderer prints no blank where a word should be');
}

/** The index over the three projects above, at the root and under the path a deployed site is served from. */
const WORK = renderWorkPage({ site: SITE, projects: [HOUNDMIND, ROAM, SKYHOOK] });
const WORK_SERVED = renderWorkPage({ site: SITE, projects: [HOUNDMIND, ROAM, SKYHOOK], base: BASE });

test('the Work index is the Night Shift floor: one h1, numbered bays, hero slices and a complete fallback', () => {
  const work = PRIMARY.find(({ path }) => path === '/work/');
  assert.ok(
    WORK.includes(`<h1>${work.label}</h1>`),
    'the index opens on a word of its own instead of the one the navigation prints for the route',
  );
  assert.equal([...WORK.matchAll(/<h1\b/g)].length, 1, 'the index prints two h1s, so its outline has two tops');
  assert.ok(WORK.includes('<main id="main" class="ns-home ns-work">'), 'the index is not on the dark work floor');
  assert.equal([...WORK.matchAll(/<a class="ns-bay" /g)].length, 3, 'the floor does not list every page in content/projects/');
  assert.equal([...WORK.matchAll(/data-ns-bay /g)].length, 3, 'not every bay is one link to its project');
  assert.equal([...WORK.matchAll(/<details class="disclosure">/g)].length, 3, 'the index does not give every project a quick-look disclosure');
  assert.ok(WORK.includes('<summary>Quick look</summary>'), 'a disclosure has no summary naming it');
  assert.ok(
    WORK.indexOf('/work/houndmind/') < WORK.indexOf('/work/roam/') &&
      WORK.indexOf('/work/roam/') < WORK.indexOf('/work/skyhook/'),
    'the index re-sorted the work, so its order is not the one the build read',
  );
  for (const slug of ['houndmind', 'roam', 'skyhook']) {
    assert.ok(WORK.includes(`href="/work/${slug}/"`), `the index prints no row linking /work/${slug}/`);
    assert.ok(WORK.includes(`data-slug="${slug}"`), `the bay for ${slug} carries no slug hook`);
  }
  for (const slug of ['houndmind', 'roam', 'skyhook']) {
    assert.ok(WORK.includes(`<a class="ns-all-name" href="/work/${slug}/">`), `the fallback list does not link /work/${slug}/`);
  }
  assert.ok(WORK.includes('<span class="ns-num" aria-hidden="true">01</span>'), 'a bay carries no number');
  assert.ok(WORK.includes('<span class="ns-all-name">HoundMind</span>'), 'a bay carries no project name');
  assert.equal([...WORK.matchAll(/class="status-stamp"/g)].length, 3, 'not every bay carries a status stamp');
  assert.ok(WORK.includes('<p class="ns-all-meta">application / 1.0.0</p>'), 'the bay drops the type or version');
  assert.ok(WORK.includes('<p class="ns-all-meta">cli / 0.1.0</p>'), 'a bay drops its version');
  assert.equal([...WORK.matchAll(/class="ns-bay-slice"/g)].length, 3, 'not every bay carries a hero slice');
  assert.ok(WORK.includes('<span class="ns-plate-initial">H</span>'), 'a pictureless bay has no typographic slice');
  assert.ok(WORK.includes('data-accent="ochre"'), 'a bay lost its fixed accent ink');
  assert.ok(!WORK.includes('data-preview'), 'the retired preview plate markup still prints');
  assert.equal([...WORK.matchAll(/role="group" aria-label="Filter projects"/g)].length, 1, 'the filter chips are not one named group');
  assert.equal([...WORK.matchAll(/class="filter-chip"/g)].length, 5, 'the index does not print the five filter chips');  for (const label of ['All', 'Released', 'In development', 'Application', 'CLI']) {
    assert.ok(WORK.includes(`>${label}</button>`), `the index prints no ${label} filter chip`);
  }
  assert.match(WORK, /<button type="button" class="filter-chip" data-work-filter="all" aria-pressed="true">All<\/button>/);
  assert.match(
    WORK,
    /<p class="ns-eyebrow ns-count" aria-live="polite">projects: <span data-work-count>3<\/span> of <span data-work-total>3<\/span><\/p>/,
    'the project count is not one compact left-aligned line',
  );
  assert.ok(WORK.includes('data-work-controls'), 'the chips carry no ready hook');
  assert.ok(WORK.includes('<details class="ns-all" data-ns-all>'), 'the floor prints no complete fallback list');
  assert.ok(WORK.includes('<summary>All work <span>03 projects</span></summary>'), 'the fallback carries no truthful count');
  assert.ok(WORK.includes('<p class="ns-all-summary">One sentence about houndmind.</p>'), 'the fallback drops a summary');
  assert.ok(WORK.includes('<span class="ns-state" data-status="released">released</span>'), 'the fallback drops a status word');
  assert.ok(WORK.includes('<script type="module" src="/site.js"></script>'), 'the Work index does not load the shared shell script every page carries');
  assert.ok(WORK.includes('<title>Work - seven-lynx</title>'), 'the index title does not name the page and the site');
  assert.ok(
    WORK.includes('<meta name="description" content="Software and articles, presented equally well.">'),
    'the index carries no description, so a search result prints the URL instead',
  );
});

test('the Work index names the two flagship benches, at their own routes, under --base', () => {
  for (const arm of Object.values(FLAGSHIP)) {
    assert.ok(
      WORK.includes(`<a href="${arm.route}">${arm.label}</a>`),
      `the index prints no link to ${arm.route}, so a reader never meets the bench`,
    );
    assert.ok(
      WORK_SERVED.includes(`<a href="${BASE.slice(0, -1)}${arm.route}">${arm.label}</a>`),
      `the bench link to ${arm.route} does not move under --base`,
    );
  }
  assert.equal(
    [...WORK.matchAll(/<nav class="ns-lab" aria-label="Flagship">/g)].length,
    1,
    'the bench is not one labelled navigation, so a reader is given two bare words',
  );
});

test('every link on the Work index is built under the base', () => {
  assert.deepEqual(
    links(WORK_SERVED),
    [
      `${BASE}styles.css`,
      '#main',
      BASE,
      `${BASE}work/`,
      `${BASE}articles/`,
      `${BASE}about/`,
      `${BASE}contact/`,
      `${BASE}work/houndmind/`,
      `${BASE}work/roam/`,
      `${BASE}work/skyhook/`,
      `${BASE}work/houndmind/`,
      `${BASE}work/roam/`,
      `${BASE}work/skyhook/`,
      `${BASE}flagship/caustic/`,
      `${BASE}flagship/caustic-2d/`,
    ],
    'a link on the index is not built by url(), so it is a path that breaks on the first deploy',
  );
});

test('the Work index refuses a tree with no work, and a call with no site page', () => {
  assert.throws(
    () => renderWorkPage({ site: SITE }),
    {
      name: 'RenderError',
      message:
        'renderWorkPage: content/projects/ holds no page, and the index is the work - a listing with nothing in it is a blank a reader scrolls past',
    },
    'an index with no work printed a page with nothing on it',
  );
  assert.throws(
    () => renderWorkPage({ projects: [ROAM] }),
    {
      name: 'RenderError',
      message: 'renderWorkPage: no site page was passed (content/site.md), and the index title carries the site name',
    },
  );
});

/** One project page carrying two pictures, written in the order a page writes them and numbered in reverse. */
const PICTURED = projectPage('pictured', {
  'images.2.path': '"images/two.webp"',
  'images.2.alt': '"One edition rendered into a folder."',
  'images.1.path': '"images/one.webp"',
  'images.1.alt': '"The main window, with one job running."',
});

test('a picture a page names is a figure, with its description on the img and its src under the base', () => {
  const html = renderProjectPage(PICTURED, { site: SITE });
  assert.ok(
    html.includes(
      '<figure class="project-hero">\n<img src="/images/one.webp" alt="The main window, with one job running." width="1600" height="900" decoding="async">',
    ),
    'the first picture the file names is printed as the hero, with its description on the img',
  );
  assert.ok(
    html.includes(
      '<div class="gallery">\n<figure class="figure">\n<img src="/images/two.webp" alt="One edition rendered into a folder." width="1280" height="720" loading="lazy" decoding="async">\n</figure>',
    ),
    'the remaining picture is printed as a figure in the gallery',
  );
  assert.ok(
    html.indexOf('/images/one.webp') < html.indexOf('/images/two.webp'),
    'the hero comes before the gallery and the numbers order the pictures',
  );
  const served = renderProjectPage(PICTURED, { site: SITE, base: BASE });
  assert.ok(
    served.includes(`src="${BASE}images/one.webp"`),
    'the src is not built by url(), so the picture breaks on the first deploy',
  );
  assert.ok(
    renderImageFigure(PICTURED, { base: BASE }).includes(`src="${BASE}images/two.webp"`),
    'the figure takes no base, so it cannot be the one the page prints',
  );
  assert.equal(renderImageFigure(ROAM), '', 'a page with no picture prints an empty figure rather than nothing');
});

test('a picture with no description, or a description with no picture, is refused by file and key', () => {
  assert.equal(
    pageRefusal(renderProjectPage, projectPage('half', { 'images.1.path': '"images/one.webp"' })),
    'content/projects/half.md: carries `images.1.path:` and no `images.1.alt:`, and a picture with no description is one a screen reader reads as "image"',
    'an image with no alt text shipped, and the launch checklist asks for one',
  );
  assert.equal(
    pageRefusal(renderProjectPage, projectPage('half', { 'images.1.alt': '"The main window."' })),
    'content/projects/half.md: carries `images.1.alt:` and no `images.1.path:`, and a description with no picture under it is a caption for nothing',
  );
  assert.throws(
    () => renderImageFigure({ fields: new Map() }),
    {
      name: 'RenderError',
      message: 'renderImageFigure: the page carries no `file`, and a refusal has to say where to fix it',
    },
    'a figure refused without saying where to fix it',
  );
});

test('a card fills its preview from the first picture, and keeps the placeholder without one', () => {
  assert.ok(
    renderProjectCard(PICTURED).includes(
      '<div class="card-preview" data-type="cli" aria-hidden="true"><img src="/images/one.webp" alt="" width="1200" height="675" loading="lazy" decoding="async"></div>',
    ),
    'a card with a picture to show prints the empty slot, and section 6 asks for a preview or a designed placeholder',
  );
  assert.ok(
    renderProjectCard(ROAM).includes('<div class="card-preview" data-type="cli" aria-hidden="true"></div>'),
    'a card with no picture prints an img a browser draws as a broken icon instead of the placeholder',
  );
  assert.throws(
    () => renderProjectCard(ROAM, { heading: 7 }),
    { name: 'RenderError', message: 'renderProjectCard: 7 is not a heading level, and a card prints h2 to h6' },
    'a card printed a heading no browser knows, so the outline it sits in is broken',
  );
});

test('a card prints the type word beside the status, because section 7 asks for a word and not a hue', () => {
  assert.ok(
    renderProjectCard(ROAM).includes('<span class="type">cli</span>'),
    'a card reaches the type only through `data-type` on its preview slot, so a reader is told what kind of thing a project is by colour alone',
  );
  assert.ok(
    renderProjectCard(SKYHOOK).includes('<span class="type">application</span>'),
    'a card prints a type word of its own instead of the one its file carries',
  );
});

test('the project page prints the links its file carries, in section 11s order, and no others', { skip: SKIP }, () => {
  const html = renderProjectPage(
    projectPage('linked', {
      'links.download': '"https://example.com/linked.zip"',
      'links.demo': '"https://example.com/linked"',
      'links.repository': '"https://github.com/seven-lynx/linked"',
    }),
    { site: SITE },
  );
  assert.ok(
    html.includes(
      '<p class="links"><a class="link" href="https://example.com/linked">Demo</a><a class="link" href="https://github.com/seven-lynx/linked">Repository</a><a class="link" href="https://example.com/linked.zip">Download</a></p>',
    ),
    'the page does not print the links the file carries, in the order section 11 names them',
  );
  assert.ok(
    !html.includes('Documentation'),
    'a link the file does not carry is printed, so the template invented an action',
  );
  for (const key of ['links.demo', 'links.repository', 'links.documentation', 'links.download']) {
    assert.ok(PLAN.includes(`\`${key}\``), `the page prints a label for ${key}, and section 11 names no such field`);
  }
  assert.ok(!PAGE.includes('class="links"'), 'a page that carries no link prints an empty block');
});

// The Articles index and the article page (`02-pages/04`). Section 8 is the design: a library a visitor can
// scan, and a reading layout with the date, the tags and a contents list that goes where it says. The
// fixtures above are reused, so the index held here is the one the build writes, and the anchors are
// proved against the page's own headings rather than against a string written to match the template.

/** The Articles index over the two articles above, at the root and under the published site's base. */
const ARTICLE_INDEX = renderArticlesPage({ site: SITE, articles: [NEWER, OLDER] });
const ARTICLE_INDEX_SERVED = renderArticlesPage({ site: SITE, articles: [NEWER, OLDER], base: BASE });

test('the Articles index is section 8s listing: one h1, then every article, featured first and then the newest', () => {
  const articles = PRIMARY.find(({ path }) => path === '/articles/');
  assert.ok(
    ARTICLE_INDEX.includes(`<h1>${articles.label}</h1>`),
    'the index opens on a word of its own instead of the one the navigation prints for the route',
  );
  assert.equal([...ARTICLE_INDEX.matchAll(/<h1\b/g)].length, 1, 'the index prints two h1s, so its outline has two tops');
  assert.equal(
    [...ARTICLE_INDEX.matchAll(/<article class="article-card">/g)].length,
    2,
    'the index does not list every page in content/articles/',
  );
  assert.ok(
    ARTICLE_INDEX.indexOf('One step, one commit') < ARTICLE_INDEX.indexOf('An article that is newer'),
    'a featured article did not lead the list, so section 8s "recent and featured articles" is only a sort',
  );
  assert.ok(
    ARTICLE_INDEX.indexOf('<h1>') < ARTICLE_INDEX.indexOf('<h2>') && !ARTICLE_INDEX.includes('<h3>'),
    'a card heading sits two levels under the h1, so the outline skips a level',
  );
  assert.ok(
    /<input type="search"/.test(ARTICLE_INDEX) && /<fieldset class="filters">/.test(ARTICLE_INDEX),
    'the index prints no field and no filter, and section 8 asks this listing to be searchable now it is one',
  );
  assert.ok(ARTICLE_INDEX.includes('<title>Articles - seven-lynx</title>'), 'the index title does not name the page and the site');
  assert.ok(
    ARTICLE_INDEX.includes('<meta name="description" content="Software and articles, presented equally well.">'),
    'the index carries no description, so a search result prints the URL instead',
  );
});

test('every link on the Articles index is built under the base', () => {
  assert.deepEqual(
    links(ARTICLE_INDEX_SERVED),
    [
      `${BASE}styles.css`,
      '#main',
      BASE,
      `${BASE}work/`,
      `${BASE}articles/`,
      `${BASE}about/`,
      `${BASE}contact/`,
      `${BASE}articles/one-step-one-commit/`,
      `${BASE}articles/a-article-that-is-newer/`,
      // The empty state's one way back, which the script reveals when nothing matches.
      `${BASE}articles/`,
    ],
    'a link on the index is not built by url(), so it is a path that breaks on the first deploy',
  );
});

test('the Articles index refuses a tree with no article, and a call with no site page', () => {
  assert.throws(
    () => renderArticlesPage({ site: SITE }),
    {
      name: 'RenderError',
      message:
        'renderArticlesPage: content/articles/ holds no page, and the index is the articles - a listing with nothing in it is a blank a reader scrolls past',
    },
    'an index with no article printed a page with nothing on it',
  );
  assert.throws(
    () => renderArticlesPage({ articles: [OLDER] }),
    {
      name: 'RenderError',
      message: 'renderArticlesPage: no site page was passed (content/site.md), and the index title carries the site name',
    },
  );
});

/** One article page at the root, and the same page under the path a deployed site is served from. */
const ARTICLE = renderArticlePage(OLDER, { site: SITE });
const ARTICLE_SERVED = renderArticlePage(OLDER, { site: SITE, base: BASE });

test('the article page is section 8s reading layout: the words, the date, the reading time and the tags', () => {
  assert.match(ARTICLE, /^<!doctype html>\n<html lang="en">\n/, 'the page does not open on its doctype and language');
  assert.ok(
    ARTICLE.includes('<title>One step, one commit - seven-lynx</title>'),
    'the title is not the page name and the site name, which is the one format section 12 sets',
  );
  assert.ok(
    ARTICLE.includes('<meta name="description" content="One sentence about one-step-one-commit.">'),
    'the page carries no description of its own, so a search result prints its URL',
  );
  assert.ok(ARTICLE.includes('<h1>One step, one commit</h1>'), 'the page does not print the title the file carries');
  assert.equal([...ARTICLE.matchAll(/<h1\b/g)].length, 1, 'the page prints two h1s, so its outline has two tops');
  assert.ok(
    ARTICLE.includes('<p class="summary">One sentence about one-step-one-commit.</p>'),
    'the introduction the file wrote is not the one a reader meets',
  );
  assert.ok(
    ARTICLE.includes('<time datetime="2026-11-02">2026-11-02</time>'),
    'the page prints no publication date, and section 8 asks for the date or the update',
  );
  assert.ok(
    ARTICLE.includes('<span class="reading-time">4 min read</span>'),
    'the page prints the reading time another way than the card does, so one field has two renderings',
  );
  assert.ok(ARTICLE.includes(renderTagList(['workflow', 'git'])), 'the page prints the tags another way than the card does');
  assert.ok(
    ARTICLE.includes('<div class="body">\n<h2 id="overview">Overview</h2>'),
    'the body is not rendered under the header, or its first heading lost the id a contents entry links',
  );
  const order = ['<header class="site-header">', '<main id="main">', '</main>', '<footer class="site-footer">'];
  const positions = order.map((part) => ARTICLE.indexOf(part));
  assert.ok(!positions.includes(-1), 'a landmark is missing, so the article page is not the shell every page is');
  assert.deepEqual(
    [...positions].sort((a, b) => a - b),
    positions,
    'the page prints its header, main and footer out of order, so the tab order is not the reading order',
  );
});

test('the article page carries the base in the chrome it prints, and its contents list links fragments', () => {
  const hrefs = links(ARTICLE_SERVED);
  assert.equal(
    hrefs[0],
    `${BASE}styles.css`,
    'the sheet is not linked under the base, so a page served from a project path loads no stylesheet',
  );
  assert.equal(hrefs[1], '#main', 'the skip link is not the fragment it has to be, because no base moves a fragment');
  assert.equal(hrefs[2], BASE, 'the link home is not built under the base, so it breaks on the first deploy');
  assert.deepEqual(
    hrefs.slice(3, 7),
    [`${BASE}work/`, `${BASE}articles/`, `${BASE}about/`, `${BASE}contact/`],
    'the navigation is not built under the base, so it breaks on the first deploy',
  );
  assert.ok(
    hrefs.slice(7).every((href) => href.startsWith('#')),
    'a link on the article page is neither under the base nor a fragment on the same page',
  );
});

test('the contents list names the pages own sections, and every entry lands on the id it names', () => {
  assert.ok(
    ARTICLE.includes('<nav class="toc" aria-label="On this page">'),
    'the article page prints no contents list, and section 8 asks a longer article for one',
  );
  const entries = [...ARTICLE.matchAll(/<a href="#([^"]+)">/g)].map((match) => match[1]);
  assert.deepEqual(
    entries,
    ['overview', 'setup', 'where-it-costs'],
    'the contents list is not the pages own `##` sections, in the order the page meets them',
  );
  for (const id of entries) {
    assert.ok(ARTICLE.includes(`id="${id}"`), `the contents list links #${id} and no heading carries that id, so the link lands nowhere`);
  }
  assert.ok(
    ARTICLE.indexOf('<nav class="toc"') < ARTICLE.indexOf('<div class="body">'),
    'the contents list comes after the prose it lists, so a reader meets it when they no longer need it',
  );

  const plain = renderArticlePage(articlePage('short', { table_of_contents: '"false"' }), { site: SITE });
  assert.ok(!plain.includes('class="toc"'), 'an article that says `table_of_contents: "false"` printed a contents list anyway');
  assert.ok(
    plain.includes('<h2 id="overview">Overview</h2>'),
    'a heading lost its id because the page lists no contents, so the section cannot be linked at all',
  );
});

test('two headings that read the same take different ids, and a code span is in the id its words make', () => {
  const body = '## Where it costs\n\nA day.\n\n## Where it costs\n\nAn hour.\n\n## Use `git` well\n\nAlways.\n';
  const page = renderArticlePage(articlePage('anchors', {}, body), { site: SITE });
  assert.ok(page.includes('<h2 id="where-it-costs">Where it costs</h2>'), 'the first heading is not anchored by its words');
  assert.ok(
    page.includes('<h2 id="where-it-costs-2">Where it costs</h2>'),
    'two sections that read the same words took one anchor, so one of them cannot be linked',
  );
  assert.ok(
    page.includes('<h2 id="use-git-well">Use <code>git</code> well</h2>'),
    'an id kept the markdown the writer typed, so the anchor depends on how a word was marked up',
  );
  assert.ok(
    page.includes('<a href="#use-git-well">Use <code>git</code> well</a>'),
    'the contents entry drops the heading markup, so the list and the section it names read differently',
  );
});

test('an article the file revised prints the revision beside the date it was published', () => {
  const revised = renderArticlePage(articlePage('revised', { updated: '"2026-12-06"' }), { site: SITE });
  assert.ok(
    revised.includes(
      '<time datetime="2026-12-04">2026-12-04</time> <span class="updated">Updated <time datetime="2026-12-06">2026-12-06</time></span>',
    ),
    'a revised article prints one date, so a reader cannot tell the page moved since it was published',
  );
  assert.ok(!ARTICLE.includes('class="updated"'), 'an article nobody revised prints an update it never had');
});

test('an article card takes the level its page nests it at, and a title that is markup is printed as text', () => {
  assert.ok(
    renderArticleCard(OLDER, { heading: 2 }).includes('<h2><a href="/articles/one-step-one-commit/">One step, one commit</a></h2>'),
    'the index prints a card at a level of its own, so the outline skips one',
  );
  assert.throws(
    () => renderArticleCard(OLDER, { heading: 7 }),
    { name: 'RenderError', message: 'renderArticleCard: 7 is not a heading level, and a card prints h2 to h6' },
    'a card printed a heading no browser knows, so the outline it sits in is broken',
  );
  const page = renderArticlePage(articlePage('x', { title: '"<script>alert(1)</script>"' }), { site: SITE });
  assert.ok(page.includes('<h1>&lt;script&gt;alert(1)&lt;/script&gt;</h1>'), 'a field is text, so a `<` in it is printed and not parsed');
  assert.ok(!page.includes('<script>alert(1)</script>'), 'an article title reached the page as markup');
});

test('the article page refuses a contents list it cannot fill, and a page with a blank in it', () => {
  assert.throws(
    () => renderArticlePage({}),
    {
      name: 'RenderError',
      message: 'renderArticlePage: the article page carries no `file`, and a refusal has to say where to fix it',
    },
    'a page refused without saying where to fix it',
  );
  assert.throws(
    () => renderArticlePage(OLDER),
    {
      name: 'RenderError',
      message: 'renderArticlePage: no site page was passed (content/site.md), and the title carries the site name',
    },
  );
  assert.equal(
    pageRefusal(renderArticlePage, articlePage('one', {}, '## Overview\n\nOnly one section.\n')),
    'content/articles/one.md: says `table_of_contents: "true"` and carries 1 `##` heading, and a contents list of one entry is not a list - add a section or set it to "false"',
    'an article with one section printed a contents list of one entry, and section 11 says a list of one is not a list',
  );
  assert.equal(
    pageRefusal(renderArticlePage, articlePage('maybe', { table_of_contents: '"maybe"' })),
    'content/articles/maybe.md: says `table_of_contents: maybe`, and the two words are "true" and "false"',
    'a word outside the two the field takes was read as one of them',
  );
  const noDate = articlePage('undated');
  noDate.fields.delete('published');
  assert.equal(
    pageRefusal(renderArticlePage, noDate),
    'content/articles/undated.md: carries no `published:`, and a card and its page say when the article was published',
    'a page that cannot print its date printed the rest of itself instead',
  );
});

test('renderTableOfContents is the landmark section 8 asks for, and it refuses a list of nothing', () => {
  assert.equal(
    renderTableOfContents([{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]),
    [
      '<nav class="toc" aria-label="On this page">',
      '<ol><li><a href="#a">A</a></li><li><a href="#b">B</a></li></ol>',
      '</nav>',
    ].join('\n'),
    'the contents list is not one labelled landmark with one link per section',
  );
  assert.throws(
    () => renderTableOfContents(),
    {
      name: 'RenderError',
      message: 'renderTableOfContents: no section was passed, and a contents list of nothing is an empty box a reader scrolls past',
    },
    'a contents list of nothing printed an empty box a reader scrolls past',
  );
});


// The About page, the Contact page and the not-found page (`02-pages/05`). Section 5 is the design:
// two routes that are the site rather than the work, and a real 404 for a host to serve on a miss.
// Section 6's fourth part arrives with them - the preview the home page owed until this step - so the
// page that has something to preview and the preview of it are held in one place. The fixtures above
// are the parser's output, so a page held here is the page the build writes.

/** The About page at the root, and the same page under the path a deployed site is served from. */
const ABOUT_PAGE = renderAboutPage(ABOUT, { site: SITE });
const ABOUT_SERVED = renderAboutPage(ABOUT, { site: SITE, base: BASE });

test('the About page is the words its file carries, with an id on every heading a link can land on', () => {
  assert.match(ABOUT_PAGE, /^<!doctype html>\n<html lang="en">\n/, 'the page does not open on its doctype and language');
  assert.ok(ABOUT_PAGE.includes('<title>About - seven-lynx</title>'), 'the title is not the page name and the site name');
  assert.ok(
    ABOUT_PAGE.includes(
      '<meta name="description" content="I build small, self-hosted tools and write down what it took to make them work.">',
    ),
    'the page carries no description of its own, so a search result prints its URL',
  );
  assert.ok(ABOUT_PAGE.includes('<h1>About</h1>'), 'the page does not print the title the file carries');
  assert.equal([...ABOUT_PAGE.matchAll(/<h1\b/g)].length, 1, 'the page prints two h1s, so its outline has two tops');
  assert.ok(
    ABOUT_PAGE.includes('<h2 id="what-i-build">What I build</h2>'),
    'a body heading lost the id a shared link lands on, and marked emits none',
  );
  assert.ok(ABOUT_PAGE.includes('<div class="body">'), 'the body is not rendered under the header');
  const order = ['<header class="site-header">', '<main id="main">', '</main>', '<footer class="site-footer">'];
  const positions = order.map((part) => ABOUT_PAGE.indexOf(part));
  assert.ok(!positions.includes(-1), 'a landmark is missing, so the About page is not the shell every page is');
  assert.deepEqual(
    [...positions].sort((a, b) => a - b),
    positions,
    'the page prints its header, main and footer out of order, so the tab order is not the reading order',
  );
});

test('the About preview is section 6s fourth part, between the articles and the closing action', { skip: SKIP }, () => {
  assert.ok(
    PLAN.includes('Use a short introduction and link to the full About page.'),
    'section 6 no longer asks the home page for a preview of the About page, so the block has no design behind it',
  );
  assert.ok(
    PLAN.includes('**More about me**'),
    'the preview links the route with a word section 6 does not name, so the block invented its own copy',
  );
  assert.ok(
    HOME.includes('<section class="about-preview" aria-labelledby="about-title">'),
    'the home page prints four of section 6s five parts, so /about/ is reachable only from the header',
  );
  const about = PRIMARY.find(({ path }) => path === '/about/');
  assert.ok(
    HOME.includes(`<h2 id="about-title">${about.label}</h2>`),
    'the preview heads itself with a word of its own instead of the one the navigation prints for the route',
  );
  assert.ok(
    HOME.includes('<p class="summary">I build small, self-hosted tools and write down what it took to make them work.</p>'),
    'the preview does not quote the line content/about.md carries, so it is a second introduction to keep in step',
  );
  assert.ok(
    HOME.includes('<a class="action" href="/about/">More about me</a>'),
    'the preview links no page, so it is a paragraph rather than a preview',
  );
  assert.ok(
    HOME.indexOf('ns-readout-title') < HOME.indexOf('about-title') &&
      HOME.indexOf('about-title') < HOME.indexOf('<section class="closing">'),
    'the preview is not the fourth of section 6s five parts, in the order the section states them',
  );
  assert.throws(
    () => renderAboutPreview({}),
    {
      name: 'RenderError',
      message:
        'renderAboutPreview: no about page was passed (content/about.md), and the preview quotes the line that page carries',
    },
    'a preview with nothing to quote printed an empty block',
  );
});


/** The Contact page at the root and under the base, and the not-found page rendered the same two ways. */
const CONTACT_PAGE = renderContactPage(CONTACT, { site: SITE });
const CONTACT_SERVED = renderContactPage(CONTACT, { site: SITE, base: BASE });
const NOT_FOUND = renderNotFound({ site: SITE });
const NOT_FOUND_SERVED = renderNotFound({ site: SITE, base: BASE });

test('the Contact page prints the ways to get in touch its file carries, in section 11s order', { skip: SKIP }, () => {
  assert.ok(CONTACT_PAGE.includes('<title>Contact - seven-lynx</title>'), 'the title is not the page name and the site name');
  assert.ok(CONTACT_PAGE.includes('<h1>Contact</h1>'), 'the page does not print the title the file carries');
  assert.equal([...CONTACT_PAGE.matchAll(/<h1\b/g)].length, 1, 'the page prints two h1s, so its outline has two tops');
  assert.ok(
    CONTACT_PAGE.includes(
      '<p class="links"><a class="link" href="mailto:seven@example.com">Email</a><a class="link" href="https://github.com/seven-lynx">GitHub</a></p>',
    ),
    'the page does not print the channels its file carries, in the order section 11 names them',
  );
  for (const key of ['links.email', 'links.github']) {
    assert.ok(PLAN.includes(`\`${key}\``), `the page prints a label for ${key}, and section 11 names no such field`);
  }
  assert.ok(
    CONTACT_PAGE.includes('<h2 id="email">Email</h2>'),
    'the body is not rendered, so the words the file wrote are a template`s problem instead of the writer`s',
  );

  const fields = new Map(CONTACT.fields);
  fields.delete('links.github');
  const emailOnly = renderContactPage({ ...CONTACT, fields }, { site: SITE });
  assert.ok(emailOnly.includes('<a class="link" href="mailto:seven@example.com">Email</a>'), 'a channel the file carries did not print');
  assert.ok(
    !emailOnly.includes('<a class="link" href="https://github.com/seven-lynx">GitHub</a>'),
    'a channel the file does not carry is printed, so the template invented a way to get in touch',
  );
});

test('a contact page with nothing to reach is refused by file and key', () => {
  const bare = new Map(CONTACT.fields);
  bare.delete('links.email');
  bare.delete('links.github');
  assert.equal(
    pageRefusal(renderContactPage, { ...CONTACT, fields: bare }),
    'content/contact.md: carries no `links.email:` and no `links.github:`, and a contact page with no way to reach anyone is a page a reader cannot act on',
    'a contact route with nothing behind it shipped as a page, and the launch checklist rules that out',
  );
});

test('the not-found page is the shell, one line, and the two actions section 6 names', () => {
  assert.ok(NOT_FOUND.includes('<title>Page not found - seven-lynx</title>'), 'the title is not the page name and the site name');
  assert.ok(NOT_FOUND.includes('<h1>Page not found</h1>'), 'the page prints no heading, so a reader meets a miss with nothing naming it');
  assert.equal([...NOT_FOUND.matchAll(/<h1\b/g)].length, 1, 'the page prints two h1s, so its outline has two tops');
  const actions = (html) =>
    [...html.matchAll(/<a class="action" href="([^"]+)">([^<]+)<\/a>/g)].map(([, href, label]) => ({ href, label }));
  assert.deepEqual(
    actions(NOT_FOUND),
    actions(renderHero({ site: SITE })),
    'the 404 offers actions of its own instead of section 6s two, so a miss sends a reader somewhere the design never named',
  );
  const order = ['<header class="site-header">', '<main id="main">', '</main>', '<footer class="site-footer">'];
  const positions = order.map((part) => NOT_FOUND.indexOf(part));
  assert.ok(!positions.includes(-1), 'a landmark is missing, so a visitor who missed a page also lost the way back');
});


test('every link on the About, Contact and not-found pages is built under the base, and an address is not', () => {
  assert.deepEqual(
    links(ABOUT_SERVED),
    [`${BASE}styles.css`, '#main', BASE, `${BASE}work/`, `${BASE}articles/`, `${BASE}about/`, `${BASE}contact/`],
    'a link on the About page is not built by url(), so it is a path that breaks on the first deploy',
  );
  assert.deepEqual(
    links(CONTACT_SERVED),
    [
      `${BASE}styles.css`,
      '#main',
      BASE,
      `${BASE}work/`,
      `${BASE}articles/`,
      `${BASE}about/`,
      `${BASE}contact/`,
      'mailto:seven@example.com',
      'https://github.com/seven-lynx',
    ],
    'the page put the base in front of an address, so a mailto: link points at a directory on this site',
  );
  assert.deepEqual(
    links(NOT_FOUND_SERVED),
    [
      `${BASE}styles.css`,
      '#main',
      BASE,
      `${BASE}work/`,
      `${BASE}articles/`,
      `${BASE}about/`,
      `${BASE}contact/`,
      `${BASE}work/`,
      `${BASE}articles/`,
    ],
    'a link on the 404 is written from the root, and a 404 is served from whatever depth missed',
  );
});

test('the prose pages print a field as text, and refuse a page they cannot name', () => {
  const fields = new Map(ABOUT.fields);
  fields.set('title', '<script>alert(1)</script>');
  const about = renderAboutPage({ ...ABOUT, fields }, { site: SITE });
  assert.ok(about.includes('<h1>&lt;script&gt;alert(1)&lt;/script&gt;</h1>'), 'a field is text, so a `<` in it is printed and not parsed');
  assert.ok(!about.includes('<script>alert(1)</script>'), 'an about title reached the page as markup');

  for (const [render, message] of [
    [renderAboutPage, 'renderAboutPage: the about page carries no `file`, and a refusal has to say where to fix it'],
    [renderContactPage, 'renderContactPage: the contact page carries no `file`, and a refusal has to say where to fix it'],
  ]) {
    assert.throws(() => render({}), { name: 'RenderError', message }, 'a page refused without saying where to fix it');
  }
  for (const [render, page, message] of [
    [
      renderAboutPage,
      ABOUT,
      'renderAboutPage: no site page was passed (content/site.md), and the title carries the site name',
    ],
    [
      renderContactPage,
      CONTACT,
      'renderContactPage: no site page was passed (content/site.md), and the title carries the site name',
    ],
  ]) {
    assert.throws(() => render(page), { name: 'RenderError', message }, 'a page printed a title with no site name in it');
  }
  assert.throws(
    () => renderNotFound({}),
    {
      name: 'RenderError',
      message: 'renderNotFound: no site page was passed (content/site.md), and the title carries the site name',
    },
    'the 404 printed a title with no site name in it',
  );

  const noSummary = new Map(CONTACT.fields);
  noSummary.delete('summary');
  assert.equal(
    pageRefusal(renderContactPage, { ...CONTACT, fields: noSummary }),
    'content/contact.md: carries no `summary:`, and the page states no introduction',
    'a page that cannot print its introduction printed the rest of itself instead',
  );
});

// The related block (`03-discovery/03`). Section 7's eighth part and section 8's last: the pages a reader
// goes on to, picked from the tags two pages share rather than from a list somebody keeps. The fixtures
// are the parser's output like every page above, so a block held here is the block the build writes, and
// the tags are chosen so that a ranking can be told from an order: `batch` shares two with the page under
// test, `shell` one, and `ledger` and `procedure` none.

/** The page under test and the three projects around it, one sharing two tags, one one, and one nothing. */
const CAMERA = projectPage('camera', { title: '"Camera"', tags: '[cli, image-generation]' });
const BATCH = projectPage('batch', { title: '"Batch"', tags: '[cli, image-generation, tooling]' });
const SHELL = projectPage('shell', { title: '"Shell"', tags: '[cli]' });
const LEDGER = projectPage('ledger', { title: '"Ledger"', tags: '[accounting]' });

/** Two articles: `series` shares a tag with the project above, `procedure` shares nothing with either. */
const SERIES = articlePage('series', { title: '"Series"', tags: '[image-generation, workflow]' });
const PROCEDURE = articlePage('procedure', { title: '"Procedure"', tags: '[workflow]' });

test('a project page ends on the projects and then the articles it shares a tag with, as cards at h3', () => {
  const page = renderProjectPage(CAMERA, {
    site: SITE,
    projects: [CAMERA, BATCH, SHELL, LEDGER],
    articles: [SERIES, PROCEDURE],
  });
  assert.ok(
    page.includes('<section class="related" aria-labelledby="related-projects-title">'),
    'the page ends without the block section 7 calls related work, so the visitor has nowhere to go next',
  );
  assert.ok(
    page.includes('<h2 id="related-projects-title">Related projects</h2>'),
    'the block prints its cards under no heading, so a reader has to identify them by their shape',
  );
  assert.ok(
    page.indexOf('related-projects-title') < page.indexOf('related-articles-title'),
    'a project page does not print its own kind first, and section 7 asks it for "other projects or articles"',
  );
  assert.ok(
    page.includes('<h3><a href="/work/batch/">Batch</a></h3>'),
    'a related project is not the card the Work index prints, at the level the outline leaves it',
  );
  assert.ok(
    page.includes('<h3><a href="/articles/series/">Series</a></h3>'),
    'the articles a project page shares a tag with are not printed beside the projects',
  );
  assert.ok(!page.includes('/work/camera/'), 'the page links to itself, which is the one link on it that says nothing');
  assert.ok(
    !page.includes('/work/ledger/') && !page.includes('/articles/procedure/'),
    'a page sharing no tag with this one is printed as related to it',
  );
  assert.ok(
    page.indexOf('</article>') < page.indexOf('related-projects-title'),
    'the block is not at the end of the page, which is where section 7 puts related work',
  );
});

test('the block ranks by how many tags two pages share, and keeps the order the build read a tie in', () => {
  const page = renderProjectPage(CAMERA, { site: SITE, projects: [SHELL, CAMERA, BATCH] });
  assert.ok(
    page.indexOf('/work/batch/') < page.indexOf('/work/shell/'),
    'a page sharing two tags is printed after one sharing one, so the ranking is the read order and not the tags',
  );

  const one = projectPage('one', { title: '"One"', tags: '[cli]' });
  const two = projectPage('two', { title: '"Two"', tags: '[cli]' });
  const centre = projectPage('centre', { title: '"Centre"', tags: '[cli, tooling]' });
  const ties = renderProjectPage(centre, { site: SITE, projects: [centre, two, one] });
  assert.ok(
    ties.indexOf('/work/two/') < ties.indexOf('/work/one/'),
    'two pages sharing one tag each were re-sorted, so the block orders by something nobody decided',
  );
});

test('the block lists three at most, because a page listing everything related to it is a second index', () => {
  const centre = projectPage('centre', { title: '"Centre"', tags: '[cli]' });
  const many = [1, 2, 3, 4, 5].map((number) => projectPage(`p${number}`, { title: `"P${number}"`, tags: '[cli]' }));
  const page = renderProjectPage(centre, { site: SITE, projects: [centre, ...many] });
  assert.equal(
    [...page.matchAll(/<article class="project-card">/g)].length,
    3,
    'the block printed more than three cards, so it is a listing rather than the foot of the page',
  );
  assert.ok(
    page.includes('/work/p1/') && !page.includes('/work/p4/'),
    'the three are not the first three the ranking kept, so the cap cut a page the ranking put first',
  );
});

test('a page that shares a tag with nothing prints no block at all, rather than an empty one', () => {
  const page = renderProjectPage(LEDGER, { site: SITE, projects: [LEDGER, CAMERA], articles: [SERIES, PROCEDURE] });
  assert.ok(
    !page.includes('class="related"'),
    'the page printed a block with nothing in it, which is an empty box a reader scrolls past',
  );
  assert.ok(!page.includes('Related projects'), 'the page printed a heading with nothing under it');
  assert.equal(
    renderRelatedContent(LEDGER, { projects: [CAMERA], articles: [SERIES] }),
    '',
    'the renderer printed a block where there is nothing to print, instead of printing nothing',
  );
});

test('an article page prints the articles before the projects, because section 8 asks it for them first', () => {
  const page = renderArticlePage(SERIES, { site: SITE, articles: [SERIES, PROCEDURE], projects: [CAMERA, LEDGER] });
  assert.ok(
    page.includes('<h2 id="related-articles-title">Related articles</h2>'),
    'an article page ends without the related articles section 8 asks for at the end',
  );
  assert.ok(
    page.includes('<h3><a href="/articles/procedure/">Procedure</a></h3>'),
    'a related article is not the card the Articles index prints, at the level the outline leaves it',
  );
  assert.ok(
    page.includes('<h3><a href="/work/camera/">Camera</a></h3>'),
    'the projects an article shares a tag with are not printed beside the articles',
  );
  assert.ok(
    page.indexOf('related-articles-title') < page.indexOf('related-projects-title'),
    'an article page prints the projects first, and section 8 names the related articles before them',
  );
  assert.ok(!page.includes('/articles/series/'), 'the page lists itself, which is the one card a reader is already on');
  assert.ok(!page.includes('/work/ledger/'), 'a page sharing no tag with this one is printed as related to it');
  assert.ok(
    page.indexOf('</article>') < page.indexOf('related-articles-title'),
    'the block is not at the end of the article, which is where section 8 puts it',
  );
});

test('every link in the related block is built under the base, like every other link on the page', () => {
  const page = renderProjectPage(CAMERA, { site: SITE, projects: [CAMERA, BATCH], articles: [SERIES], base: BASE });
  const related = page.slice(page.indexOf('<section class="related"'));
  assert.deepEqual(
    links(related),
    [`${BASE}work/batch/`, `${BASE}articles/series/`],
    'a link in the block is written from the root, so it breaks on the first deploy like any other',
  );
});

test('the block refuses a page it cannot name, a group this site has not got, and a heading no browser knows', () => {
  assert.throws(
    () => renderRelatedContent({}),
    {
      name: 'RenderError',
      message: 'renderRelatedContent: the page carries no `file`, and a refusal has to say where to fix it',
    },
    'a block refused without saying where to fix it',
  );
  assert.throws(
    () => renderRelatedContent(CAMERA, { kind: 'projects' }),
    {
      name: 'RenderError',
      message: 'renderRelatedContent: projects is not a group this site has, and a page is `work` or `articles`',
    },
    'a kind that is neither of the two routes was read as one of them',
  );
  assert.throws(
    () => renderRelatedContent(CAMERA, { heading: 7 }),
    { name: 'RenderError', message: 'renderRelatedContent: 7 is not a heading level, and a card prints h2 to h6' },
    'a card printed a heading no browser knows, so the outline it sits in is broken',
  );

  const bare = projectPage('bare');
  bare.fields.delete('tags');
  assert.equal(
    cardRefusal(renderRelatedContent, bare),
    'content/projects/bare.md: carries no `tags:`, and the related block is picked by the tags two pages share',
    'a page the block cannot pick from printed the rest of the page and said nothing',
  );
});

// The series (`10-field-guides/03`). An article body cannot link another page - `renderBody` adds heading
// `id`s and every internal `href` is `url()`'s - so the one link that crosses from one part of an article
// to another is the one `renderSeries` builds. This holds the order, the part a reader is on, the page
// that belongs to no series, the related block that leaves the siblings to the tree, and the five
// things a series can get wrong.

/** Three parts of one article, handed over in an order that is not the reading order. */
const PART_TWO = articlePage('part-two', { title: '"Part two"', series: '"a-article"', 'series.part': '"2"' });
const PART_ONE = articlePage('a-article', { title: '"An article"', series: '"a-article"', 'series.part': '"1"' });
const PART_THREE = articlePage('part-three', { title: '"Part three"', series: '"a-article"', 'series.part': '"3"' });
const ARTICLE_TREE = [PART_TWO, PART_ONE, PART_THREE];

/** The tree one article page printed, from its nav to the `</nav>` that closes that nav and not the header's. */
function treeOf(html) {
  const at = html.indexOf('<nav class="series"');
  return html.slice(at, html.indexOf('</nav>', at));
}

/** The message a series page refuses with, when the pages around it are the ones handed in. */
function seriesRefusal(page, articles) {
  try {
    renderArticlePage(page, { site: SITE, articles });
  } catch (error) {
    if (error instanceof RenderError) return error.message;
    throw error;
  }
  return assert.fail('the page rendered, and a series that is not a tree is the defect this refuses');
}

test('a series prints as a tree, in part order, with the part a reader is on printed as text', () => {
  const page = renderArticlePage(PART_TWO, { site: SITE, articles: ARTICLE_TREE });
  assert.ok(
    page.includes('<nav class="series" aria-label="Parts of An article">'),
    'the tree prints no navigation, or one a screen reader cannot name after the page it starts at',
  );
  assert.ok(
    page.includes('<p class="series-part">Part 2 of 3</p>'),
    'the page does not say which part of how many it is, so a reader cannot tell where they are',
  );
  assert.deepEqual(
    links(treeOf(page)),
    ['/articles/a-article/', '/articles/part-three/'],
    'the tree is out of order, or it links the page a reader is already on',
  );
  assert.ok(
    page.includes('<li class="current"><span>Part two</span></li>'),
    'the part a reader is on is a link or an empty entry, so the tree says nothing about where they are',
  );
  assert.equal(
    (page.match(/aria-current=/g) ?? []).length,
    1,
    'the page spends a second `aria-current`, and section 10 holds a page to one mark the header navigation already makes',
  );
});

test('every link in the tree is built under the base, like every other link on the page', () => {
  assert.deepEqual(
    links(renderSeries(PART_ONE, { articles: ARTICLE_TREE, base: BASE })),
    [`${BASE}articles/part-two/`, `${BASE}articles/part-three/`],
    'a link in the tree is written from the root, so it breaks on the first deploy like any other',
  );
});

test('an article that belongs to no series prints no tree, and the related block leaves the siblings to it', () => {
  assert.equal(renderSeries(OLDER, { articles: [OLDER] }), '', 'a page in no series printed a tree anyway');
  const neighbour = articlePage('neighbour', { title: '"Neighbour"' });
  const page = renderArticlePage(PART_TWO, { site: SITE, articles: [...ARTICLE_TREE, neighbour] });
  const related = page.slice(page.indexOf('<section class="related"'));
  assert.ok(related.includes('/articles/neighbour/'), 'an article sharing a tag is missing from the related block');
  assert.ok(
    !related.includes('/articles/part-three/'),
    'a sibling is printed twice on one page - once as the tree and once as a relation',
  );
});

test('the tree refuses a series that is not a tree', () => {
  assert.equal(
    seriesRefusal(PART_ONE, [PART_ONE]),
    'content/articles/a-article.md: is the only page of `series: a-article`, and a tree of one entry is not a tree - add a second part or drop the two fields',
    'a series of one page printed a tree of one entry',
  );

  const stranger = articlePage('stranger', { series: '"no-such-article"', 'series.part': '"2"' });
  assert.equal(
    seriesRefusal(stranger, [PART_ONE, PART_TWO, stranger]),
    'content/articles/stranger.md: says `series: no-such-article`, and no article carries `slug: no-such-article` - a series is named for the page it starts at',
    'a series named for a page the library has not got was rendered as one',
  );

  const placed = articlePage('placed', { series: '"a-article"' });
  assert.equal(
    seriesRefusal(placed, [PART_ONE, PART_TWO, placed]),
    'content/articles/placed.md: carries `series: a-article` and no `series.part:`, and a page with no place in the order is one the tree cannot place',
    'a page with no part number was given one',
  );

  const loose = articlePage('loose', { 'series.part': '"4"' });
  assert.equal(
    seriesRefusal(loose, [PART_ONE, PART_TWO, loose]),
    'content/articles/loose.md: carries `series.part:` and no `series:`, and a part with no series is a page with no article around it',
    'a part with no series printed a tree around nothing',
  );

  const numbered = articlePage('numbered', { series: '"a-article"', 'series.part': '"two"' });
  assert.equal(
    seriesRefusal(numbered, [PART_ONE, PART_TWO, numbered]),
    'content/articles/numbered.md: says `series.part: two`, and a part is a whole number from 1',
    'a part number that is not a number was ordered as one',
  );

  const twice = articlePage('twice', { series: '"a-article"', 'series.part': '"2"' });
  assert.equal(
    seriesRefusal(twice, [PART_ONE, PART_TWO, twice]),
    'content/articles/twice.md: `series: a-article` reads the parts 1, 2, 2, and a series is numbered from 1 with no gap and no duplicate',
    'two pages claiming one part number were printed as a tree',
  );
});


// `30-og-image/02`: the picture a project page already prints as its hero is the one its share card
// names. The address is absolute because a crawler fetches it from a host, not from the page: under
// `--base` alone there is no host to fetch from, so a build told no origin prints no line, and the
// card stays the page's summary.
test('a project page hands its own first picture to the head as an absolute og:image', () => {
  const served = renderProjectPage(PICTURED, {
    site: SITE,
    base: BASE,
    origin: 'https://seven-lynx.github.io',
  });
  assert.ok(
    served.includes(
      '<meta property="og:image" content="https://seven-lynx.github.io/seven-lynx-dot-com/images/one.webp">',
    ),
    'the hero the page prints is the picture its card names, at the address a crawler fetches it from',
  );
  assert.equal(served.match(/og:image/g).length, 1, 'a card names one picture, not the whole gallery');

  const bare = renderProjectPage(PICTURED, { site: SITE, base: BASE });
  assert.ok(!bare.includes('og:image'), 'a build told no origin prints no og:image, because no host serves it');

  const unpictured = renderProjectPage(PROJECT, { site: SITE, base: BASE, origin: 'https://seven-lynx.github.io' });
  assert.ok(!unpictured.includes('og:image'), 'a project with no picture prints no og:image, and its card is its summary');
});