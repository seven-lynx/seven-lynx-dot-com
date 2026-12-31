// `37-sitemap-names-the-day-each-page-changed/04`: a sitemap names the day each page changed, or the suite
// says so.
//
// Read on 2026-12-31 against this tree built with `--base /seven-lynx-dot-com/ --origin
// https://seven-lynx.github.io`: `dist/sitemap.xml` carried 41 `<loc>` and 26 `<lastmod>`. The 26 were the
// articles alone - the eight Work pages carried no date, because `dated()` reads `updated` and `published`
// and `content/projects/` stated neither - and five of those articles stated a publication day that was also
// the day the voice pass at `d38fc0f` rewrote them. Section 15 states the rule the omission broke: every route
// the sitemap lists carries the day the file behind it names.
//
// The cases read the tree this suite builds, the way `test/flagship-reachable.test.js` does, so the sitemap
// is the one the build writes rather than one a fixture drew: a page that loses its date is a red run naming
// the file, and the two counts cannot drift apart in a sentence nobody runs.

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildSite } from '../src/build.js';
import { RenderError } from '../src/render.js';
import { sitemap } from '../src/publish.js';
import { FLAGSHIP } from '../src/flagship.js';

const CONTENT = fileURLToPath(new URL('../content/', import.meta.url));

/** The two halves of the address the deploy answers at, so the tree read here is the tree Pages serves. */
const ORIGIN = 'https://seven-lynx.github.io';
const BASE = '/seven-lynx-dot-com/';

/** A day as the sitemap writes it. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Every `<url>` the sitemap writes, as the address and the day that follows it (or an empty string). */
function entries(outRoot) {
  const xml = readFileSync(join(outRoot, 'sitemap.xml'), 'utf8');
  return [...xml.matchAll(/<url>\n([\s\S]*?)<\/url>/g)].map(([, body]) => ({
    loc: (/<loc>([^<]+)<\/loc>/.exec(body) ?? [])[1] ?? '',
    lastmod: (/<lastmod>([^<]+)<\/lastmod>/.exec(body) ?? [])[1] ?? '',
  }));
}

/**
 * One built tree, shared by the cases below because each asks the same tree a different question. It is
 * built at load for the reason `test/flagship-reachable.test.js` states, and the removal is registered on
 * the process so a red run still leaves no directory behind.
 */
const tree = mkdtempSync(join(tmpdir(), 'seven-lynx-sitemap-dates-'));
process.on('exit', () => rmSync(tree, { recursive: true, force: true }));
buildSite({ contentRoot: CONTENT, outRoot: tree, base: BASE, origin: ORIGIN });

test('every route the sitemap lists carries a day', () => {
  const rows = entries(tree);
  assert.ok(rows.length > 0, 'the sitemap lists no route, so the cases below would pass over nothing');
  const undated = rows.filter(({ lastmod }) => lastmod === '').map(({ loc }) => loc);
  assert.deepEqual(
    undated,
    [],
    `the sitemap lists ${undated.length} route(s) with no <lastmod>, so a crawler is told nothing changed: ${undated.join(', ')}`,
  );
});

test('every day a sitemap names is a YYYY-MM-DD day', () => {
  for (const { loc, lastmod } of entries(tree)) {
    assert.match(lastmod, DAY, `the sitemap dates ${loc} as \`${lastmod}\`, and a date is \`YYYY-MM-DD\``);
  }
});

test('an article is dated by its revision, and its review is not its publication', () => {
  const revised = entries(tree).find(({ loc }) => loc.endsWith('/articles/self-hosted-first/'));
  assert.ok(revised !== undefined, 'the sitemap lists no `/articles/self-hosted-first/`, so the case proves nothing');
  assert.equal(
    revised.lastmod,
    '2026-12-22',
    'the sitemap dates an article by its first day where its file carries a later `updated` day',
  );
});

test('a Work page is dated by the day its own file names', () => {
  const work = entries(tree).filter(({ loc }) => /\/work\/[^/]+\/$/.test(loc));
  assert.equal(work.length, 8, `the sitemap lists ${work.length} Work page(s), and content/projects/ holds eight`);
  for (const { loc, lastmod } of work) {
    assert.match(lastmod, DAY, `the sitemap dates ${loc} as \`${lastmod}\`, and a Work page states its own day`);
  }
  const videodyne = work.find(({ loc }) => loc.endsWith('/work/videodyne/'));
  assert.equal(videodyne?.lastmod, '2026-12-31', 'the sitemap dates a Work page by a day its file does not carry');
});

test('the two flagship benches carry the day their route was written', () => {
  const routes = Object.values(FLAGSHIP).map((arm) => `${ORIGIN}${BASE.slice(0, -1)}${arm.route}`);
  for (const path of routes) {
    const row = entries(tree).find(({ loc }) => loc === path);
    assert.ok(row !== undefined, `the sitemap lists no \`${path}\``);
    assert.match(row.lastmod, DAY, `the sitemap dates ${path} as \`${row.lastmod}\`, and a bench is a route this build wrote`);
  }
});

test('the sitemap refuses a page it cannot date, by the file that carries neither day', () => {
  const undated = {
    file: 'content/projects/undated.md',
    fields: new Map([
      ['title', 'Undated'],
      ['slug', 'undated'],
      ['summary', 'One sentence about a page with no day.'],
    ]),
  };
  assert.throws(
    () => sitemap({ projects: [undated], base: BASE, origin: ORIGIN, built: '2026-12-31' }),
    (error) =>
      error instanceof RenderError &&
      error.message.includes('content/projects/undated.md') &&
      error.message.includes('published') &&
      error.message.includes('sitemap'),
    'a project page with no `published` and no `updated` was dated with nothing rather than refused',
  );
});

test('the sitemap refuses a build that names no day for the routes no file stands behind', () => {
  assert.throws(
    () => sitemap({ projects: [], articles: [], base: BASE, origin: ORIGIN }),
    (error) => error instanceof RenderError && error.message.includes('states no day'),
    'a route with no content file behind it was dated with nothing rather than refused',
  );
});
