// The one check over the tree the build wrote: every internal link in `dist/` resolved to a file in
// `dist/`, or named in one line. `docs/plan.md` section 12 lists the link check beside the front matter,
// the routing, the search index and the sitemap - a module in `src/` with a `node:test` suite beside it -
// and section 15's "check links regularly" is `04-publishing/03`'s, which is the step that owed this file.
//
// What it reads, and why each one is a link. An `href` is a link a reader can follow, a `src` and a `poster`
// are files a browser fetches, and the Articles index's `data-index` is the path `src/query.js` fetches the
// search index from: four attributes, one question - does the tree hold what the page names. The attributes are read
// with a pattern over the page rather than with a parser, because `src/render.js` writes one attribute per
// line and never an entity in a path, and because a second reader of HTML would be a second answer to what
// a page says. `test/links.test.js` reads the very pages the renderer wrote, so the pattern is not belief.
//
// What it does not check. A value carrying a scheme, or starting with `//`, is somebody else's address and
// is left alone: `url()` makes that call when the page is rendered (`src/render.js:176`), and a checker
// with its own opinion would disagree with the tree it is checking. Told an `--origin`, the site's own
// absolute addresses are this site's again - a `canonical`, an `og:url`, a sitemap `<loc>`, a feed `<id>`
// and the `Sitemap:` line - so the origin is stripped and the rest resolved like any other path, which is
// how a build given the wrong half of an address is caught after the fact. A tree checked with no
// `--origin` still has those three files read, because they name a host themselves and the path inside
// them is the part `--base` owns. Nothing here calls the network and nothing here rebuilds:
// `node src/serve.js` is how a page is seen, and a check that needed a server would be a check nobody runs
// on a plane.
//
// Every refusal is one of four, because a message whose tail is free text is a message two runs spell two
// ways. `not under the base` is a path written for the root - it works in a preview of `dist/` and 404s on
// the project page it deploys to, and it is the one defect `--base` exists to prevent. `no file in the
// tree` is a link to a page, a stylesheet, a script or a picture the build did not write. `no id for the
// fragment` is `#heading` naming nothing on the page it lands on. `not a path` is a value with a `..`, a
// backslash or a broken `%` escape in it, refused rather than resolved.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ORIGIN } from './publish.js';
import { url } from './render.js';
import { target } from './serve.js';

/** The tree the build writes, and the one path a page is served at when it is the root's. */
const OUT = 'dist';
const AT_ROOT = '/';

/** The file a directory is served from, so `/work/` and `/work/index.html` are one link and not two. */
const INDEX = 'index.html';

/** The three files a crawler reads, which are links too - absolute ones, and checked the same way. */
const SITEMAP = 'sitemap.xml';
const FEED = 'feed.xml';
const ROBOTS = 'robots.txt';

/** The four attributes a browser follows something through, as `src/render.js` prints them. */
const ATTRIBUTES = /\s(href|src|poster|data-index)="([^"]*)"/g;

/** A value that is somebody else's address: a scheme, or a host with no path in front of it. */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * The four reasons a link names nothing, and the whole vocabulary: `test/links.test.js` holds every one of
 * them to a tree that is broken on purpose, so a fifth reason is a decision rather than a typo.
 */
export const REASONS = {
  outside: 'not under the base',
  missing: 'no file in the tree',
  fragment: 'no id for the fragment',
  path: 'not a path',
};

/** What each flag takes, for the line a flag with nothing after it answers with. */
const TAKES = {
  root: 'the tree the build wrote',
  base: 'the path that tree was built under',
  origin: 'the scheme and the host it was built for',
};

/** A tree that is not there, a tree with no page in it, or an address that needs an origin to be read. */
export class LinkError extends Error {
  constructor(message) {
    super(message);
    this.name = 'LinkError';
  }
}

/** A path as a message writes it: forward slashes, so Windows and Linux print the same line. */
function slash(path) {
  return path.split(sep).join('/');
}

/**
 * Every link one page names, as the values themselves, in the order the page prints them. `&amp;` is the
 * one entity that can stand in a link this tree writes - `escapeHtml` puts it there - so it is turned back
 * into the `&` the path carries rather than left to look like a file nobody has.
 */
export function attributesIn(html) {
  return [...String(html).matchAll(ATTRIBUTES)].map(([, , value]) => value.replace(/&amp;/g, '&'));
}

/**
 * One link as the path in the tree it names, or the reason it names none: `{ path, fragment }`,
 * `{ refused }` or `{ external: true }`. Pure, because the filesystem is `checkLinks`'s job - so the four
 * refusals are provable on a string, and a link in a page is the same question as a `<loc>` in a sitemap.
 *
 * `from` is the route the page is served at, so a relative link resolves against the directory a browser
 * would resolve it against. A value starting with `/` is this site's path and has to start with the prefix
 * `url()` wrote, which is why a hard-coded `/work/` is caught in a tree built under `/seven-lynx-dot-com/`.
 */
export function locate(href, { from = AT_ROOT, base = AT_ROOT, origin = '' } = {}) {
  let value = String(href ?? '').trim();
  if (SCHEME.test(value) || value.startsWith('//')) {
    if (origin === '' || !value.startsWith(String(origin))) return { external: true };
    value = value.slice(String(origin).length);
    if (!value.startsWith(AT_ROOT)) return { refused: REASONS.path };
  }
  const hash = value.indexOf('#');
  const bare = (hash === -1 ? value : value.slice(0, hash)).split('?')[0];
  let path;
  let fragment;
  try {
    const served =
      bare === ''
        ? url(from, base)
        : bare.startsWith(AT_ROOT)
          ? bare
          : new URL(bare, `https://site.invalid${url(from, base)}`).pathname;
    path = decodeURIComponent(served);
    fragment = hash === -1 || value.slice(hash + 1) === '' ? '' : decodeURIComponent(value.slice(hash + 1));
  } catch {
    return { refused: REASONS.path };
  }
  const prefix = url('', base);
  if (!path.startsWith(prefix)) return { refused: REASONS.outside };
  const rest = path.slice(prefix.length);
  if (rest.split('/').some((part) => part === '..' || part.includes('\\') || part.includes('\0'))) {
    return { refused: REASONS.path };
  }
  return { path: `/${rest}`, fragment };
}

/** The route a page in the tree is served at: `work/index.html` is `/work/`, `404.html` is `/404.html`. */
function routeOf(file) {
  const at = file.endsWith(INDEX) ? file.slice(0, -INDEX.length) : file;
  return `/${at}`;
}

/** Whether the file a fragment lands on carries the `id` it names, which is the id `renderBody` prints. */
function hasId(file, fragment) {
  if (!file.endsWith('.html') || !existsSync(file)) return false;
  return readFileSync(file, 'utf8').includes(`id="${fragment}"`);
}

/**
 * The addresses the three crawler files name, as `{ from, href }` pairs, or nothing when the build wrote
 * none of them - which is what a build told no origin does. They are absolute by construction
 * (`src/publish.js` says why), so a pair is read only after the origin is stripped.
 */
function addressLinks(tree) {
  const pairs = [];
  const at = (name) => join(tree, name);
  if (existsSync(at(SITEMAP))) {
    for (const [, href] of readFileSync(at(SITEMAP), 'utf8').matchAll(/<loc>([^<]*)<\/loc>/g)) {
      pairs.push({ from: SITEMAP, href });
    }
  }
  if (existsSync(at(FEED))) {
    const text = readFileSync(at(FEED), 'utf8');
    for (const [, href] of text.matchAll(/<id>([^<]*)<\/id>/g)) pairs.push({ from: FEED, href });
    for (const [, href] of text.matchAll(/<link\b[^>]*\bhref="([^"]*)"/g)) pairs.push({ from: FEED, href });
  }
  if (existsSync(at(ROBOTS))) {
    for (const [, href] of readFileSync(at(ROBOTS), 'utf8').matchAll(/^Sitemap:\s*(\S+)\s*$/gm)) {
      pairs.push({ from: ROBOTS, href });
    }
  }
  return pairs;
}

/**
 * The scheme and host an absolute address carries, or `''` for a value that is not one: the three crawler
 * files state the host themselves, so a check told no `--origin` still reads the path inside them rather
 * than skipping a link the site publishes. The path is the part `--base` owns, and the part that goes
 * wrong when a tree is built for one address and checked against another.
 */
function authorityOf(href) {
  try {
    return new URL(String(href)).origin;
  } catch {
    return '';
  }
}

/**
 * Every internal link in the tree, checked: `{ tree, files, links, broken }`, where `links` counts the ones
 * this site owns and `broken` holds `{ from, href, why }` in the order the pages were read. A tree that is
 * not there, or that holds no page, is refused rather than reported clean - an empty tree has every link
 * resolved and no link at all.
 *
 * `base` is the path the tree was built under and `origin` the host it was built for, so the check is told
 * what the build was told. The mapping from a path to a file is `src/serve.js`'s `target()`, which is the
 * point of importing it: a link this accepts is a link the preview answers.
 */
export function checkLinks({ root = OUT, base = AT_ROOT, origin = '' } = {}) {
  const tree = resolve(String(root));
  if (!existsSync(tree) || !statSync(tree).isDirectory()) {
    throw new LinkError(`${slash(tree)}/: is not there, and the check reads the tree the build wrote`);
  }
  const pages = readdirSync(tree, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.html'))
    .sort();
  if (pages.length === 0) {
    throw new LinkError(`${slash(tree)}/: holds no page, and a tree with nothing in it links to nothing`);
  }

  const broken = [];
  let links = 0;

  /** One link, adjudicated: the count, or the reason - never both, so the two numbers cannot drift. */
  function check(from, route, href, where = origin) {
    const found = locate(href, { from: route, base, origin: where });
    if (found.external !== undefined) return;
    links += 1;
    if (found.refused !== undefined) {
      broken.push({ from, href, why: found.refused });
      return;
    }
    const file = target(tree, found.path);
    if (file === null || !existsSync(file) || !statSync(file).isFile()) {
      broken.push({ from, href, why: REASONS.missing });
      return;
    }
    if (found.fragment !== '' && !hasId(file, found.fragment)) {
      broken.push({ from, href, why: REASONS.fragment });
    }
  }

  for (const file of pages) {
    const html = readFileSync(join(tree, file), 'utf8');
    const at = slash(file);
    for (const href of attributesIn(html)) check(at, routeOf(at), href);
  }

  for (const { from, href } of addressLinks(tree)) {
    check(from, AT_ROOT, href, origin === '' ? authorityOf(href) : origin);
  }

  return { tree: slash(tree), files: pages.length, links, broken };
}

/**
 * The command's arguments: `--root` the tree (`dist`), `--base` the path it was built under, `--origin` the
 * host it was built for. A flag the command does not have is refused rather than ignored, because a check
 * told `--bsae` would resolve every link against a base the build never used and report a clean tree.
 *
 * `--base` is refused with a scheme in it, the way `node src/serve.js` refuses one: a base is a path, and
 * the host is the other flag's one job. `--origin` is held to `src/publish.js`'s rule, so the value the
 * check strips is the value a build would have written.
 */
export function parseArgs(argv = []) {
  const args = { root: OUT, base: AT_ROOT, origin: '' };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const flag = ['--root', '--base', '--origin'].find((name) => arg === name || arg.startsWith(`${name}=`));
    if (flag === undefined) {
      throw new LinkError(
        `${arg}: is not an argument this command takes, and --root, --base and --origin are the three it has`,
      );
    }
    const key = flag.slice(2);
    if (arg.startsWith(`${flag}=`)) {
      args[key] = arg.slice(flag.length + 1);
      continue;
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new LinkError(`${flag}: nothing follows it, and the flag takes ${TAKES[key]}`);
    }
    args[key] = value;
    index += 1;
  }
  if (args.base.includes('://')) {
    throw new LinkError(
      `${args.base}: is not a path, and --base takes the path the tree was built under - the host is what --origin carries`,
    );
  }
  if (args.origin !== '' && !ORIGIN.test(args.origin)) {
    throw new LinkError(
      `${args.origin}: is not an origin, and the flag takes a scheme and a host with no path - \`--origin https://seven-lynx.github.io\``,
    );
  }
  return args;
}

/**
 * The command: check the tree `node src/build.js` wrote, print one line per break and then the count. The
 * count is the evidence - `163 internal links checked` is a number with a tree behind it - and the exit
 * code is the gate, so a script can run this and mean it. `log` is a seam, the way `src/build.js`'s is, so
 * what the command says is provable without reading a console.
 */
export function main({ root = OUT, base = AT_ROOT, origin = '', log = console.log } = {}) {
  const { tree, files, links, broken } = checkLinks({ root, base, origin });
  for (const { from, href, why } of broken) log(`${from}: ${href} [${why}]`);
  const counted = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  log(
    `${counted(files, 'page', 'pages')} in ${tree}/, ${counted(links, 'internal link', 'internal links')} checked: ${
      broken.length === 0 ? 'none broken' : `${broken.length} broken`
    }`,
  );
  return broken;
}

/** Run as a command, not imported: a broken link is one line each, and the exit code is the answer. */
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (main(parseArgs(process.argv.slice(2))).length > 0) process.exitCode = 1;
  } catch (error) {
    console.error(`links: ${error.message}`);
    process.exitCode = 1;
  }
}
