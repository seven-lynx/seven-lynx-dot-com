// `03-discovery/04`: the metadata, the sitemap and the feed. This file holds them - the head's canonical
// and `og:` lines, `dist/sitemap.xml`, `dist/feed.xml` and `dist/robots.txt` - because a page a crawler
// cannot find and a feed whose `<id>` is a path are both invisible from a browser tab.
//
// The three files exist only when the build was told an origin, so half of this file is the absence: no
// origin means no canonical, no `<loc>`, and one printed line naming the flag instead of three files
// quietly missing. That is the decision `src/build.js` records and `src/publish.js` states in its own
// words, and it is why the parse tests for `--origin` sit in `test/build.test.js` beside `--base`: one
// file owns the command's arguments.
//
// The deploy is read here for the same reason: `.github/workflows/pages.yml` is the tree's only caller of
// `--origin`, so the workflow a push to `main` runs is held beside the three files that exist only when a
// build was told a host. `test/workflow.test.js` holds the suite's own gate; this is the one that publishes.
//
// Every tree is temporary and removed again, and every page is a string the parser reads rather than a
// `Map` written by hand, so what these tests prove is the modules joined - the parser, the renderer's
// field readers, the three file builders and the build.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import test from 'node:test';

import { buildSite, main } from '../src/build.js';
import { parseFrontMatter } from '../src/frontmatter.js';
import { feed, robots, sitemap } from '../src/publish.js';
import { absoluteUrl, renderHead } from '../src/render.js';

/** A path as the build reports it, so an expectation and an output are compared in one alphabet. */
const slash = (path) => path.split(sep).join('/');

/** The two halves of the address the site answers at today, and the whole of it. */
const ORIGIN = 'https://seven-lynx.github.io';
const BASE = '/seven-lynx-dot-com/';
const SITE_URL = `${ORIGIN}${BASE}`;

/** The line `main` prints when a build was told no origin, so the absence is stated rather than silent. */
const NO_ORIGIN =
  'sitemap.xml, feed.xml, robots.txt: not written, and --origin is the flag that makes their addresses absolute';

/** The deploy, read as text: the one file in the tree that passes `--origin`, because it is the one with a host. */
const PAGES = new URL('../.github/workflows/pages.yml', import.meta.url);

/** Every workflow the repository runs, read as text, because a runtime is a fact about all of them at once. */
const WORKFLOWS = ['pages.yml', 'test.yml'].map((name) => ({
  name: `.github/workflows/${name}`,
  text: readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8'),
}));

/**
 * The first major of each action whose `action.yml` reads `using: node24`, read on 2026-12-05, because a
 * Node 20 action is a deprecation the runner annotates on every run and then stops running: the annotation
 * is issue #6, and a pin below its floor is the defect that filed it. `upload-pages-artifact` is composite
 * and has no runtime of its own, so `@v5` is the major that wraps an `upload-artifact` at `node24`.
 */
const NODE24_FLOOR = {
  'actions/checkout': 5,
  'actions/setup-node': 5,
  'actions/upload-pages-artifact': 5,
  'actions/deploy-pages': 5,
};

/** One page as the parser reads it: front matter, a blank line, the body. */
function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return `${lines.join('\n')}\n`;
}

/** One parsed page, under the name a refusal quotes. */
function parsed(text, file) {
  return { file, ...parseFrontMatter(text, { file }) };
}

/** The site's own page: the identity and the one line every page's head repeats. */
const SITE = parsed(
  page([
    ['title', 'seven-lynx'],
    ['summary', 'Software and articles, presented equally well.'],
  ]),
  'content/site.md',
);

/** One project page: the fields a card prints, and no date, because a project page carries none. */
function project(slug, body = `## Overview\n\n${slug} is one page.`) {
  return parsed(
    page(
      [
        ['title', `"${slug}"`],
        ['slug', `"${slug}"`],
        ['summary', `"One sentence about ${slug}."`],
        ['status', '"in-development"'],
        ['type', '"cli"'],
        ['featured', '"false"'],
        ['tags', '[cli, tooling]'],
      ],
      body,
    ),
    `content/projects/${slug}.md`,
  );
}

/** One article page, carrying the date the sitemap and the feed both read. */
function article(slug, { published = '2026-12-04', updated = '', title = slug } = {}) {
  const fields = [
    ['title', `"${title}"`],
    ['slug', `"${slug}"`],
    ['summary', `"One sentence about ${slug}."`],
    ['published', `"${published}"`],
    ['featured', '"false"'],
    ['tags', '[workflow, git]'],
    ['reading_time', '"4"'],
    ['table_of_contents', '"false"'],
  ];
  if (updated !== '') fields.push(['updated', `"${updated}"`]);
  return parsed(page(fields, `## Overview\n\n${slug} is an article.`), `content/articles/${slug}.md`);
}

/** One project page: the fields a card prints, and the day its own file states. */
function datedProject(slug, day = '2026-12-22') {
  const fields = [
    ['title', `"${slug}"`],
    ['slug', `"${slug}"`],
    ['summary', `"One sentence about ${slug}."`],
    ['published', `"${day}"`],
    ['status', '"in-development"'],
    ['type', '"cli"'],
    ['featured', '"false"'],
    ['tags', '[cli, tooling]'],
  ];
  return parsed(page(fields, `## Overview\n\n${slug} is one page.`), `content/projects/${slug}.md`);
}

/** The work the sitemap lists, in the order a directory listing hands it over. */
const WORK = [datedProject('calotype'), datedProject('roam')];

/** The library it lists beside them. */
const LIBRARY = [article('one-step-one-commit')];

/** Every `<loc>` in a sitemap, in the order it prints them. */
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc);

/** Every `<lastmod>` in a sitemap, paired with the `<loc>` it belongs to. */
function lastmods(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>\n\s*<lastmod>([^<]+)<\/lastmod>/g)].map(([, loc, day]) => `${loc} ${day}`);
}

/** The `<title>` of every entry, in the order the feed prints them, which is the feed's whole ranking. */
const entryTitles = (xml) => [...xml.matchAll(/<entry>\n\s*<title>([^<]+)<\/title>/g)].map(([, title]) => title);

test('the sitemap lists every route once, in the order the navigation reads, and no page a miss serves', () => {
  const xml = sitemap({ projects: WORK, articles: LIBRARY, base: BASE, origin: ORIGIN, built: '2026-12-31' });

  assert.deepEqual(
    locs(xml),
    [
      SITE_URL,
      `${SITE_URL}work/`,
      `${SITE_URL}work/calotype/`,
      `${SITE_URL}work/roam/`,
      `${SITE_URL}flagship/caustic/`,
      `${SITE_URL}flagship/caustic-2d/`,
      `${SITE_URL}articles/`,
      `${SITE_URL}articles/one-step-one-commit/`,
      `${SITE_URL}about/`,
      `${SITE_URL}contact/`,
    ],
    'the sitemap is not one absolute address per route in the navigation order, or it lists a miss or a route the site does not serve',
  );
  assert.ok(!xml.includes('404.html'), 'the sitemap offers a crawler the page served on a miss');
  assert.ok(!xml.includes('/search/'), 'the sitemap lists the route 03-discovery/02 decided the site does not serve');
  assert.match(
    xml,
    /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/,
    'the file does not open as a sitemap',
  );
  assert.ok(xml.endsWith('</urlset>\n'), 'the sitemap is not closed, so a crawler reads half of it');
});

test('an article dates its entry by its revision and then its first day, and a project by its own day', () => {
  const BUILD_DAY = '2026-12-31';
  const xml = sitemap({
    projects: WORK,
    articles: [
      article('first', { published: '2026-12-01' }),
      article('revised', { published: '2026-11-01', updated: '2026-12-05' }),
    ],
    base: BASE,
    origin: ORIGIN,
    built: BUILD_DAY,
  });

  assert.deepEqual(
    lastmods(xml),
    [
      `${SITE_URL} ${BUILD_DAY}`,
      `${SITE_URL}work/ ${BUILD_DAY}`,
      `${SITE_URL}work/calotype/ 2026-12-22`,
      `${SITE_URL}work/roam/ 2026-12-22`,
      `${SITE_URL}flagship/caustic/ ${BUILD_DAY}`,
      `${SITE_URL}flagship/caustic-2d/ ${BUILD_DAY}`,
      `${SITE_URL}articles/ ${BUILD_DAY}`,
      `${SITE_URL}articles/first/ 2026-12-01`,
      `${SITE_URL}articles/revised/ 2026-12-05`,
      `${SITE_URL}about/ ${BUILD_DAY}`,
      `${SITE_URL}contact/ ${BUILD_DAY}`,
    ],
    'a sitemap names a first date where the file carries a revision, invents a date for a page that has none, or dates a route no file stands behind by anything but the day the build wrote it',
  );
});

test('the three files refuse a missing origin by name, and a path where a host belongs', () => {
  const cases = [
    ['sitemap', (origin) => sitemap({ projects: WORK, articles: LIBRARY, base: BASE, origin })],
    ['feed', (origin) => feed({ site: SITE, articles: LIBRARY, base: BASE, origin })],
    ['robots', (origin) => robots({ base: BASE, origin })],
  ];
  for (const [what, build] of cases) {
    assert.throws(
      () => build(''),
      {
        name: 'RenderError',
        message: new RegExp(`^${what}: carries no origin, and a sitemap's <loc> and a feed's <id> have to be absolute`),
      },
      `${what} wrote addresses a crawler cannot fetch`,
    );
    assert.throws(
      () => build('/x/'),
      { name: 'RenderError', message: /was given `\/x\/`, and an origin is a scheme and a host with no path/ },
      `${what} accepted a path as an origin, so --base and the host are one value in two places`,
    );
  }
});

test('the feed is Atom, newest first, and every entry is the page it links to', () => {
  const xml = feed({
    site: SITE,
    articles: [
      article('oldest', { published: '2026-11-01' }),
      article('newest', { published: '2026-12-04' }),
      article('middle', { published: '2026-12-01' }),
    ],
    base: BASE,
    origin: ORIGIN,
  });

  assert.deepEqual(
    entryTitles(xml),
    ['newest', 'middle', 'oldest'],
    'the feed is not newest first, so a subscriber reads the old news first',
  );
  assert.match(
    xml,
    /^<\?xml version="1.0" encoding="UTF-8"\?>\n<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom">/,
    'the file is not an Atom feed',
  );
  assert.ok(
    xml.includes(`<id>${SITE_URL}feed.xml</id>`),
    'the feed carries no absolute id, and an id that moves with the host is a feed a reader sees twice',
  );
  assert.ok(
    xml.includes('<title>Articles - seven-lynx</title>'),
    'the feed is not named for the route and the site the way a page title is',
  );
  assert.ok(
    xml.includes('<subtitle>Software and articles, presented equally well.</subtitle>'),
    'the feed states no line of its own',
  );
  assert.ok(
    xml.includes('<updated>2026-12-04T00:00:00Z</updated>'),
    'the feed is not stamped with the newest date it carries',
  );
  assert.ok(
    xml.includes('<published>2026-12-04T00:00:00Z</published>'),
    'a day is printed as a bare date, and no feed reader parses that as a stamp',
  );
  assert.ok(
    xml.includes(`<id>${SITE_URL}articles/newest/</id>`),
    'an entry is identified by something other than the page it links to',
  );
  assert.ok(
    xml.includes(`<link rel="alternate" type="text/html" href="${SITE_URL}articles/newest/"/>`),
    'an entry does not link its page at its absolute address',
  );
  assert.ok(xml.includes('<summary>One sentence about newest.</summary>'), 'an entry quotes no sentence of its own');
  assert.ok(!xml.includes('newest is an article'), 'an entry carries the body, which is a second rendering of one page');
  assert.ok(xml.includes('<category term="workflow"/>'), 'an entry files the article by none of the tags it carries');
});

test('two articles on one day keep the order the build read them in', () => {
  const xml = feed({
    site: SITE,
    articles: [article('first', { published: '2026-12-04' }), article('second', { published: '2026-12-04' })],
    base: BASE,
    origin: ORIGIN,
  });
  assert.deepEqual(entryTitles(xml), ['first', 'second'], 'a tie in dates re-ordered the pages, so the feed ranks by nothing');
});

test('a title holding an ampersand is escaped once', () => {
  const xml = feed({ site: SITE, articles: [article('and-and', { title: 'Q&A notes' })], base: BASE, origin: ORIGIN });
  assert.ok(xml.includes('<title>Q&amp;A notes</title>'), 'an ampersand reached the feed unescaped, so the file is not XML');
  assert.ok(!xml.includes('&amp;amp;'), 'a title was escaped twice, so a reader sees `&amp;` where the file wrote `&`');
});

test('the feed refuses what it cannot name, fill or stamp', () => {
  assert.throws(
    () => feed({ articles: LIBRARY, base: BASE, origin: ORIGIN }),
    { name: 'RenderError', message: /^feed: no site page was passed \(content\/site\.md\)/ },
    'a feed was written with no identity to carry',
  );
  assert.throws(
    () => feed({ site: SITE, base: BASE, origin: ORIGIN }),
    { name: 'RenderError', message: /^feed: content\/articles\/ holds no page/ },
    'a feed was written with nothing to update it',
  );
  assert.throws(
    () => feed({ site: SITE, articles: [article('undated', { published: 'December 2026' })], base: BASE, origin: ORIGIN }),
    {
      name: 'RenderError',
      message: /content\/articles\/undated\.md: says `published: December 2026`, and a day is `YYYY-MM-DD`/,
    },
    'a date the feed cannot stamp was printed as a stamp',
  );
});

test('robots.txt welcomes every crawler and names the sitemap at its absolute address', () => {
  assert.equal(
    robots({ base: BASE, origin: ORIGIN }),
    ['User-agent: *', 'Allow: /', '', `Sitemap: ${SITE_URL}sitemap.xml`, ''].join('\n'),
    'the crawler policy does not name the sitemap, so it is found only by guessing a path',
  );
});

test('one absolute address is the base and the origin together, and a bare path without one', () => {
  assert.equal(absoluteUrl('/work/', BASE, ORIGIN), `${SITE_URL}work/`, 'an absolute address dropped a half of the site address');
  assert.equal(absoluteUrl('/work/', BASE), '/seven-lynx-dot-com/work/', 'without an origin the link is not the path under the base');
  assert.equal(absoluteUrl('/work/', BASE, `${ORIGIN}/`), `${SITE_URL}work/`, 'a trailing slash on the host doubled the one url() writes');
});

test('a head with an origin names the page absolutely, and one without it adds nothing', () => {
  const meta = renderHead({
    title: 'calotype - seven-lynx',
    description: 'One sentence about calotype.',
    base: BASE,
    path: '/work/calotype/',
    siteName: 'seven-lynx',
    origin: ORIGIN,
    type: 'article',
  }).join('\n');

  assert.ok(
    meta.includes(`<link rel="canonical" href="${SITE_URL}work/calotype/">`),
    'a page served at a host states no canonical address, so two paths to it are two pages to a crawler',
  );
  assert.ok(meta.includes('<meta property="og:type" content="article">'), 'a page that is one piece of writing does not say so');
  assert.ok(meta.includes('<meta property="og:title" content="calotype - seven-lynx">'), 'a shared link carries no title');
  assert.ok(
    meta.includes('<meta property="og:url" content="https://seven-lynx.github.io/seven-lynx-dot-com/work/calotype/">'),
    'a shared link carries no address',
  );
  assert.ok(meta.includes('<meta property="og:site_name" content="seven-lynx">'), 'a shared link does not name the site');
  assert.ok(
    meta.includes(`<link rel="alternate" type="application/atom+xml" href="${BASE}feed.xml"`),
    'no page names the feed, so a reader who wants to subscribe has to guess a path',
  );
  assert.ok(!meta.includes('og:image'), 'a card claims a picture this tree does not have');

  const bare = renderHead({ title: 'work', description: 'One sentence.' }).join('\n');
  for (const absent of ['rel="canonical"', 'og:', 'atom+xml']) {
    assert.ok(!bare.includes(absent), `a head with no origin printed \`${absent}\`, which names an address nothing serves`);
  }
});

/** One whole content tree in a temporary directory: the files every route needs and nothing else. */
function tree() {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-publish-'));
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
      ],
      '## Overview\n\ncalotype is one page.',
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
        ['table_of_contents', '"false"'],
      ],
      '## Overview\n\nOne page.',
    ),
  };
  for (const [name, text] of Object.entries(files)) {
    const path = join(content, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return { root, content, out: join(root, 'dist') };
}

test('a build with an origin writes the three files after the search index, and reports them', (t) => {
  const { root, content, out } = tree();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const written = buildSite({ contentRoot: content, outRoot: out, base: BASE, origin: ORIGIN });

  assert.deepEqual(
    written.filter((file) => /(sitemap|feed|robots)/.test(file)),
    ['sitemap.xml', 'feed.xml', 'robots.txt'].map((name) => slash(join(out, name))),
    'the build did not write the sitemap, the feed and the crawler policy, or reported them out of order',
  );
  assert.equal(
    written[written.indexOf(slash(join(out, 'search-index.json'))) + 1],
    slash(join(out, 'sitemap.xml')),
    'the three files are not written after the search index, so the order the command prints is not the order it wrote',
  );
  for (const name of ['sitemap.xml', 'feed.xml', 'robots.txt']) {
    assert.ok(existsSync(join(out, name)), `${name} was reported and is not there`);
  }
  assert.ok(
    readFileSync(join(out, 'sitemap.xml'), 'utf8').includes(`${SITE_URL}work/calotype/`),
    'the page the build read is not in the sitemap it wrote',
  );
  assert.ok(
    readFileSync(join(out, 'feed.xml'), 'utf8').includes(`${SITE_URL}articles/one-step-one-commit/`),
    'the article the build read is not in the feed it wrote',
  );
});

test('a build with no origin writes none of the three, and says which flag would', (t) => {
  const { root, content, out } = tree();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const lines = [];
  const written = main({ contentRoot: content, outRoot: out, base: BASE, log: (line) => lines.push(line) });

  for (const name of ['sitemap.xml', 'feed.xml', 'robots.txt']) {
    assert.ok(!existsSync(join(out, name)), `${name} was written from paths, and a <loc> of a path is a file a crawler ignores`);
    assert.ok(!written.includes(slash(join(out, name))), `${name} was reported as written and is not`);
  }
  assert.equal(
    lines[0],
    NO_ORIGIN,
    'the absence of the three files was silent, so a deploy without an origin ships and nobody is told',
  );

  const withOrigin = main({ contentRoot: content, outRoot: out, base: BASE, origin: ORIGIN, log: () => {} });
  assert.ok(
    withOrigin.includes(slash(join(out, 'sitemap.xml'))),
    'the line and the files disagree about a build that was told a host',
  );
});

test('the Pages workflow builds dist at the address the site answers at, and never commits it', () => {
  assert.ok(
    existsSync(PAGES),
    '.github/workflows/pages.yml: the deploy section 12 names is not here, so a push to main builds a tree nothing publishes',
  );
  const workflow = readFileSync(PAGES, 'utf8');

  // One `node src/build.js` line carries both halves: `--base` alone writes every link under the project
  // path and no `<loc>` beside it, and `--origin` alone writes a sitemap pointing at a host that does not
  // serve this repository. Section 15 makes the line the one thing that puts the files on the site.
  const build = workflow.split(/\r?\n/).find((line) => line.includes('node src/build.js'));
  assert.ok(build !== undefined, 'no step runs `node src/build.js`, so the artifact holds nothing this tree built');
  assert.ok(
    build.includes(`--base ${BASE}`),
    `the build line does not pass \`--base ${BASE}\`, so every link in the deployed tree lands beside the project path`,
  );
  assert.ok(
    build.includes(`--origin ${ORIGIN}`),
    `the build line does not pass \`--origin ${ORIGIN}\`, so the deploy carries no sitemap, no feed and no robots.txt`,
  );

  assert.match(workflow, /^on:\s*$/m, 'the workflow has no `on:` block, so nothing says when it runs');
  assert.match(workflow, /branches:\s*\[main\]/, 'nothing says a push to main is what publishes');
  assert.match(
    workflow,
    /workflow_dispatch:/,
    'the deploy cannot be run by hand, so a first run that fails for a setting has no second',
  );
  assert.match(
    workflow,
    /npm ci/,
    'the job never installs from the lockfile, so the tree it builds is not the tree this file tests',
  );
  assert.match(
    workflow,
    /actions\/upload-pages-artifact@v\d+[\s\S]*path:\s*dist/,
    'the artifact is not `dist`, so the host receives a directory this build never wrote',
  );
  assert.match(workflow, /needs:\s*build/, 'the deploy does not wait on the build, so it can publish an older artifact');
  assert.match(workflow, /pages:\s*write/, 'the deploy job may not write Pages without the permission');
  assert.match(workflow, /id-token:\s*write/, 'no OIDC token, so Pages cannot be told this artifact came from this run');
  assert.match(
    workflow,
    /name:\s*github-pages/,
    'the deployment names no environment, so nobody can see where the site is served from',
  );
  for (const forbidden of ['git add', 'git commit', 'git push', 'npm install']) {
    assert.ok(
      !workflow.includes(forbidden),
      `the workflow runs \`${forbidden}\`, and dist/ is the output of a command rather than a source`,
    );
  }
});

test('every action a workflow runs targets a runtime GitHub still runs', () => {
  for (const { name, text } of WORKFLOWS) {
    const used = [...text.matchAll(/uses:\s*(\S+)@(\S+)/g)].map(([, action, version]) => ({ action, version }));
    assert.notEqual(used.length, 0, `${name}: no \`uses:\` line, so the file says nothing about what it runs`);
    for (const { action, version } of used) {
      const floor = NODE24_FLOOR[action];
      const major = Number(/^v(\d+)$/.exec(version)?.[1]);
      assert.notEqual(
        floor,
        undefined,
        `${name} runs \`${action}\`, which this test has no runtime for - read its \`action.yml\` \`using:\` field and add its floor`,
      );
      assert.ok(
        Number.isInteger(major),
        `${name} runs \`${action}@${version}\`, which is not a \`v<major>\` pin, so nobody reading the file knows what runtime it asks for`,
      );
      assert.ok(
        major >= floor,
        `${name} runs \`${action}@${version}\` on the Node 20 runtime the runner annotates, where \`@v${floor}\` is the first major that targets Node 24 (issue #6)`,
      );
    }
  }
});
