// The three files that tell a machine what this site is, and nothing that runs in a browser: `sitemap.xml`
// for the pages, `feed.xml` for the articles, and `robots.txt` naming the sitemap so a crawler does not have
// to guess a path. They sit with the pages the build writes - a page a crawler cannot find is a page
// nobody links.
//
// Every address here is absolute, because a sitemap's `<loc>` and a feed's `<id>` are not paths: this is
// the one place in the tree where `absoluteUrl()` is what a link has to be, and `03-discovery/04` decided
// that the origin comes from the command line (`--origin`) rather than from the content. With no origin
// the build does not write these three files at all, because three files full of relative addresses are
// three files the reader they exist for cannot use.
//
// Both functions take the pages the build already read, the way `src/search.js` does, so a title in a feed
// and the title on the page it links to are one string rather than two that drift. The fields are read
// through `src/render.js`'s `word` and `list`, so a page this file refuses is refused in the words the
// renderer would use, naming the file and the key.
//
// What is deliberately not here. No 404 in the sitemap: a miss is not a page to index. No full body in the
// feed: the summary is the sentence the page stands behind, and a second rendering of markdown in the feed
// would be a second answer to what the page says.

import { PRIMARY, RenderError, absoluteUrl, escapeHtml, list, word } from './render.js';
import { FLAGSHIP } from './flagship.js';

/** Section 5's four routes a sitemap lists, as the paths they are served at. */
const WORK = '/work/';
const ARTICLES = '/articles/';
const ABOUT = '/about/';
const CONTACT = '/contact/';

/** The two files these functions are, as the names the build writes them under at the site root. */
const SITEMAP = '/sitemap.xml';
const FEED = '/feed.xml';

/** An origin as the flag hands it over: a scheme and a host, and no path - the path is `--base`'s. */
export const ORIGIN = /^https?:\/\/[^/?#]+$/;

/** A day, as section 11 fixes it. A feed turns it into a stamp; a sitemap repeats it. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The origin these files are written under, or a refusal that says why there is none. `src/build.js`
 * refuses a flag before it gets here, so this is the module stating its own input: a caller that hands it
 * an empty string or a path is told which of the two it did.
 */
function originOf(origin, what) {
  const value = String(origin ?? '');
  if (value === '') {
    throw new RenderError(`${what}: carries no origin, and a sitemap's <loc> and a feed's <id> have to be absolute`);
  }
  if (!ORIGIN.test(value)) {
    throw new RenderError(
      `${what}: was given \`${value}\`, and an origin is a scheme and a host with no path - the path is what --base carries`,
    );
  }
  return value;
}

/**
 * The date a page last changed, as its own file states it: `updated` when it has one, `published` else. A page
 * carrying neither is refused by name, because a sitemap that writes a `<loc>` with no day is a crawler told
 * nothing about the page - and the day is the file's, never one read out of a commit. `what` names the caller
 * the refusal is about, so a build names the file and the field the author has to add.
 */
function dated(page, what) {
  for (const key of ['updated', 'published']) {
    const value = page?.fields?.get(key);
    if (typeof value !== 'string') continue;
    if (!DAY.test(value)) {
      throw new RenderError(`${page.file}: says \`${key}: ${value}\`, and a day is \`YYYY-MM-DD\``);
    }
    return value;
  }
  throw new RenderError(
    `${page?.file ?? what}: carries no \`published\` and no \`updated\`, and ${what} dates every page it lists`,
  );
}

/**
 * The day the tree behind a route was written, for the routes no content file stands behind: the home page,
 * both indexes, the two benches, About and Contact. It is the build's own day - `src/build.js` hands the
 * module the day it read the clock - and a caller that names none is refused, because a route dated with an
 * empty string is the half a crawler is told nothing about.
 */
function treeDay(built, route) {
  if (typeof built !== 'string' || !DAY.test(built)) {
    throw new RenderError(
      `${route}: is a route no content file stands behind, and the build states no day it wrote the tree as \`${built}\``,
    );
  }
  return built;
}

/** The route one page is served at, read from the slug its file carries so a feed and a card agree. */
function route(page, kind) {
  return `/${kind}/${word(page, 'slug', 'the sitemap lists the page at the slug it carries')}/`;
}

/** A day as the RFC 3339 stamp a feed requires, or a refusal naming the file and the key that wrote it. */
function stamp(date, page, key) {
  if (!DAY.test(date)) {
    throw new RenderError(
      `${page.file}: says \`${key}: ${date}\`, and a feed carries an RFC 3339 stamp from a \`YYYY-MM-DD\` day`,
    );
  }
  return `${date}T00:00:00Z`;
}

/** One `<url>`: the absolute address, and the date the file carries when it carries one. */
function entry(path, lastmod, base, origin) {
  const lines = [`    <loc>${escapeHtml(absoluteUrl(path, base, origin))}</loc>`];
  if (lastmod !== '') lines.push(`    <lastmod>${escapeHtml(lastmod)}</lastmod>`);
  return ['  <url>', ...lines, '  </url>'].join('\n');
}

/**
 * `dist/sitemap.xml`: every route the site serves, in the order the navigation and the build agree on -
 * home, the Work index and its pages, the two flagship benches, the Articles index and its pages, About,
 * Contact. `/404.html` is not listed, because a miss is not a page to index, and `/search/` is not listed,
 * because `03-discovery/02` decided the site does not serve it.
 *
 * Every route carries a `<lastmod>`. A Work page's and an article's is the day its own file names, through
 * `dated()`: `updated` when the file has one and `published` when it has not, so a sitemap stating the first
 * day of a revised page is the defect `37-sitemap-names-the-day-each-page-changed` repaired. A route no
 * content file stands behind - the home page, both indexes, the two benches, About and Contact - carries
 * `built`, the day `src/build.js` wrote the tree, because the tree is the only thing that says when that
 * route changed.
 *
 * An arm is listed at the route `FLAGSHIP` names rather than at a path written here, so the sitemap and
 * the page that loads the bundle are one address.
 */
export function sitemap({ projects = [], articles = [], base = '/', origin = '', built = '' } = {}) {
  const where = originOf(origin, 'sitemap');
  const day = (route) => treeDay(built, route);
  const urls = [
    entry('/', day('/'), base, where),
    entry(WORK, day(WORK), base, where),
    ...projects.map((page) => entry(route(page, 'work'), dated(page, 'sitemap'), base, where)),
    ...Object.values(FLAGSHIP).map((arm) => entry(arm.route, day(arm.route), base, where)),
    entry(ARTICLES, day(ARTICLES), base, where),
    ...articles.map((page) => entry(route(page, 'articles'), dated(page, 'sitemap'), base, where)),
    entry(ABOUT, day(ABOUT), base, where),
    entry(CONTACT, day(CONTACT), base, where),
  ];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}


/** One `<entry>`: the article's own words, its absolute address, and the two dates Atom asks for. */
function feedEntry(page, base, origin) {
  const title = word(page, 'title', 'the feed names the entry');
  const summary = word(page, 'summary', 'the entry says what the page it links to is about');
  const tags = list(page, 'tags', 'the entry files the article by the tags it carries');
  const published = word(page, 'published', 'the entry says when the article was published');
  const updated = dated(page, 'feed');
  const link = absoluteUrl(route(page, 'articles'), base, origin);
  return [
    '  <entry>',
    `    <title>${escapeHtml(title)}</title>`,
    `    <id>${escapeHtml(link)}</id>`,
    `    <link rel="alternate" type="text/html" href="${escapeHtml(link)}"/>`,
    `    <published>${escapeHtml(stamp(published, page, 'published'))}</published>`,
    `    <updated>${escapeHtml(stamp(updated, page, 'updated'))}</updated>`,
    `    <summary>${escapeHtml(summary)}</summary>`,
    ...tags.map((tag) => `    <category term="${escapeHtml(tag)}"/>`),
    '  </entry>',
  ].join('\n');
}

/**
 * `dist/feed.xml`: the articles as Atom 1.0, newest first by `updated` and then `published`, with ties in the
 * order the build read them. Newest first because a feed is read from the top, and the listing's order is
 * section 8's - a feed that inherited it would show the oldest entry to a subscriber who came for the new
 * one.
 *
 * `<title>` is the route's own word and the site name, joined the way section 12 joins every page title, so
 * the feed and the page it points at cannot disagree about what the library is called. The `<summary>` is
 * the page's own sentence rather than its body: the body would be a second rendering of one article, in a
 * file whose job is to say what changed.
 *
 * An article's `published` is required (`test/content.test.js` holds every article to it), and an `updated` that
 * is not a day stops here rather than printing a stamp a reader's client cannot parse.
 */
export function feed({ site, articles = [], base = '/', origin = '' } = {}) {
  const where = originOf(origin, 'feed');
  if (site?.file === undefined) {
    throw new RenderError('feed: no site page was passed (content/site.md), and the feed carries the identity');
  }
  const siteTitle = word(site, 'title', 'the feed carries the site name');
  const pitch = word(site, 'summary', 'the feed states the one line the site is');
  const named = PRIMARY.find(({ path }) => path === ARTICLES);
  if (named === undefined) {
    throw new RenderError(`feed: PRIMARY no longer names ${ARTICLES}, and the feed is that route's`);
  }
  if (articles.length === 0) {
    throw new RenderError('feed: content/articles/ holds no page, and a feed with no entry has no date to be updated by');
  }

  const entries = articles
    .map((page, index) => ({ page, index, date: dated(page) }))
    .sort((left, right) => (left.date === right.date ? left.index - right.index : left.date < right.date ? 1 : -1));
  const self = absoluteUrl(FEED, base, where);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <title>${escapeHtml(`${named.label} - ${siteTitle}`)}</title>`,
    `  <subtitle>${escapeHtml(pitch)}</subtitle>`,
    `  <id>${escapeHtml(self)}</id>`,
    `  <link rel="self" type="application/atom+xml" href="${escapeHtml(self)}"/>`,
    `  <link rel="alternate" type="text/html" href="${escapeHtml(absoluteUrl(ARTICLES, base, where))}"/>`,
    `  <updated>${escapeHtml(stamp(entries[0].date, entries[0].page, 'published'))}</updated>`,
    `  <author><name>${escapeHtml(siteTitle)}</name></author>`,
    ...entries.map(({ page }) => feedEntry(page, base, where)),
    '</feed>',
    '',
  ].join('\n');
}

/**
 * `dist/robots.txt`: every crawler welcome, and the sitemap named at its absolute address. It is two lines
 * of policy and one of address, and the address is the only part that could be wrong - which is why the
 * sitemap is named here instead of being left for a crawler to guess at `/sitemap.xml`.
 */
export function robots({ base = '/', origin = '' } = {}) {
  const where = originOf(origin, 'robots');
  return ['User-agent: *', 'Allow: /', '', `Sitemap: ${absoluteUrl(SITEMAP, base, where)}`, ''].join('\n');
}
