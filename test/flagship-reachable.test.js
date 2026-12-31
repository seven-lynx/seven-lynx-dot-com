// `36-flagship-reachable/03`: every page the build writes is reachable, or the suite says so.
//
// Read on 2026-12-31 against this tree built with `--base /seven-lynx-dot-com/ --origin
// https://seven-lynx.github.io`: 41 pages carried an `index.html`, `dist/sitemap.xml` listed 39, and the
// two it left out were `/flagship/caustic/` and `/flagship/caustic-2d/` - two pages a reader could only
// meet by typing the address, and a crawler was never told they exist. Section 15 states the rule the
// omission broke: the sitemap "lists every route the site serves".
//
// So the rule is a gate rather than a sentence. This file builds the tracked `content/` into a temporary
// tree, then asks three questions of that tree. A page with no `href` from the home page and no `<loc>` in
// the sitemap is a page nobody reaches, and it is named the way the measurement named the two benches.
//
// The walk follows one hop: the home page prints a link to every index, and the header prints the four
// primary routes on every page, so a page one hop from home is a page a reader meets without a search
// engine. A page that needs a second hop - an article reached only from the Articles index - is a page a
// crawler is told about, and case 2 is what holds that half. Both halves are checked, and neither is
// assumed.

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildSite } from '../src/build.js';
import { FLAGSHIP } from '../src/flagship.js';

const CONTENT = fileURLToPath(new URL('../content/', import.meta.url));

/** The two halves of the address the deploy answers at, so the tree read here is the tree Pages serves. */
const ORIGIN = 'https://seven-lynx.github.io';
const BASE = '/seven-lynx-dot-com/';

/** Every `index.html` under the tree, as the route it is served at. */
function routes(outRoot) {
  const found = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name === 'index.html') {
        const route = path.slice(outRoot.length).split('\\').join('/').replace(/^\//, '').replace(/index\.html$/, '');
        found.push(`${BASE}${route}`);
      }
    }
  };
  walk(outRoot);
  return found.sort();
}

/** Every `<loc>` in the sitemap, as the path it names rather than the address a crawler reads. */
function listed(outRoot) {
  const xml = readFileSync(join(outRoot, 'sitemap.xml'), 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map(([, loc]) => loc.replace(`${ORIGIN}`, ''))
    .sort();
}

/** Every `href` one page prints, as an absolute path on this site, with the fragment and query dropped. */
function hrefs(outRoot, route) {
  const file = route === BASE ? join(outRoot, 'index.html') : join(outRoot, route.slice(BASE.length), 'index.html');
  const html = readFileSync(file, 'utf8');
  return [...html.matchAll(/href="([^"]+)"/g)]
    .map(([, href]) => href)
    .filter((href) => href.startsWith(BASE))
    .map((href) => href.split('#')[0].split('?')[0])
    .filter((href) => href !== '' && href !== BASE);
}

/**
 * One built tree, shared by the three cases below because each asks the same tree a different question.
 * It is built at load rather than inside a case: a tree a case removes when it ends is a tree the next
 * case reads as missing, and the failure then names the temp directory instead of the page that is
 * stranded. The removal is registered on the process, so a red run still leaves no directory behind.
 */
const tree = mkdtempSync(join(tmpdir(), 'seven-lynx-reachable-'));
process.on('exit', () => rmSync(tree, { recursive: true, force: true }));
// The temp root this process was started with is the one this suite uses, and it is read here rather than
// assumed: a relative root handed to `mkdtempSync` is a tree the walk below cannot read, and a suite that
// fails on where it was run is not a gate on what it holds.
buildSite({ contentRoot: CONTENT, outRoot: tree, base: BASE, origin: ORIGIN });

test('the build wrote a page, so the cases below are not passing over nothing', () => {
  assert.ok(routes(tree).length > 0, 'the build wrote no page, so the cases below would pass over nothing');
});

test('every page the build writes is one hop from the home page or listed in the sitemap', () => {
  const reached = new Set(hrefs(tree, BASE));
  const crawled = new Set(listed(tree));
  const stranded = routes(tree).filter((route) => !reached.has(route) && !crawled.has(route));
  assert.deepEqual(
    stranded,
    [],
    `a page nobody reaches: ${stranded.join(', ')} - a reader cannot follow a link to it and a crawler is not told it exists`,
  );
});

test('the sitemap lists each flagship arm exactly once, at the route that arm loads its bundle from', () => {
  const locs = listed(tree);
  for (const arm of Object.values(FLAGSHIP)) {
    const served = `${BASE.slice(0, -1)}${arm.route}`;
    assert.equal(
      locs.filter((loc) => loc === served).length,
      1,
      `the sitemap does not name ${served} exactly once, so the bench is a page a crawler is never told about`,
    );
  }
});

test('every address the sitemap offers is a page the tree holds, so a crawler is not sent to a 404', () => {
  const pages = new Set(routes(tree));
  const missing = listed(tree).filter((route) => !pages.has(route));
  assert.deepEqual(missing, [], `the sitemap names a page the build does not write: ${missing.join(', ')}`);
});
