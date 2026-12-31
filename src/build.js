// One tree in, one tree out. `buildSite` reads `content/`, writes `dist/` and returns the files it
// wrote, because the command prints what it wrote and a build that says nothing is a build nobody
// can check.
//
// What is built today, and what is still owed. `dist/index.html`, the home page, rendered by
// `renderHomePage`; `dist/work/index.html`, the Work index, rendered by `renderWorkPage`; one
// `dist/work/<slug>/index.html` per page in `content/projects/`, rendered by `renderProjectPage`;
// `dist/articles/index.html`, the Articles index, rendered by `renderArticlesPage`; one
// `dist/articles/<slug>/index.html` per page in `content/articles/`, rendered by `renderArticlePage`;
// `dist/about/index.html` and `dist/contact/index.html`, rendered by `renderAboutPage` and
// `renderContactPage` from the two content files that are the site rather than the work;
// `dist/404.html`, rendered by `renderNotFound`, one file at the root because that is the name a static
// host serves for a miss; `dist/images/` and `dist/video/`, copied from `content/images/` and
// `content/video/`, because a figure or a video whose `src` names a file the site does not serve is
// media that 404s; `dist/styles.css`, copied from
// `src/styles.css`, because every page links it through `url()` and a link to a file the build did not
// write is a page dressed by nothing; `dist/site.js`, copied from `src/site.js`, because every page
// loads the shell and reading script and a script a page links and the build never wrote is a header
// that never condenses; `dist/query.js`, copied from `src/query.js`, because the Articles index loads
// the one search script and a script a page links and the build never wrote is a search field that
// answers nothing; and `dist/search-index.json`, written by `searchIndex` from the
// same pages rather than from a second reading of the tree, because search is one
// generated index of what the pages already say and a copy of a title is a search that disagrees with
// the page it links to. With `--origin`, the build also writes `dist/sitemap.xml`, `dist/feed.xml` and
// `dist/robots.txt` from `src/publish.js`: the three files that tell a crawler what the site is, and the
// three that cannot be written without an absolute address, so a build at the root writes none of them
// and says which flag would. Every route the navigation links is required -
// `content/projects/`, `content/articles/`, `content/about.md` and `content/contact.md` - because a route
// that answers with a 404 is worse than a build that stops and says which path is missing.
// Every page carries the shell - a header, a main and a footer - and every link in it is built by
// `url()`, so `--base` is the one thing that moves them all: `node src/build.js` at the root, and
// `node src/build.js --base /seven-lynx-dot-com/` for a project page on GitHub Pages.
//
// Every page is read, parsed and rendered before any file is written. A page the parser or the
// renderer refuses therefore leaves `dist/` as it was, instead of a site with the broken page
// silently missing from it: a build that dies at the sixth card must not look like a build that
// worked. `test/build.test.js` holds both halves on temp trees, and `node src/build.js` over the
// real `content/` is the only thing that proves the pages themselves build.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { buildSync } from 'esbuild';

import { parseFrontMatter } from './frontmatter.js';
import { wordsIn, readingMinutes } from './reading-time.js';
import { renderFlagshipPage } from './flagship.js';
import { ORIGIN, feed, robots, sitemap } from './publish.js';
import {
  IMAGE_TYPES,
  VIDEO_TYPES,
  renderAboutPage,
  renderContactPage,
  renderArticlePage,
  renderArticlesPage,
  renderHomePage,
  renderNotFound,
  renderProjectPage,
  renderWorkPage,
} from './render.js';
import { searchIndex } from './search.js';

/** The site's own page, which every page title carries the name of. */
const SITE = 'site.md';

/** The line `src/serve.js` reads to learn the base this tree was built with, instead of parsing a page. */
const BASE_SENTINEL = '.base';

/** The directory the work is read from: one page per file, and the strip the home page selects from. */
const PROJECTS = 'projects';

/** The directory the articles are read from: one page per file, and the index that lists them all. */
const ARTICLES = 'articles';

/** The directory a page's `images.N.path` names, copied out with the pages so the figures resolve. */
const IMAGES = 'images';

/** The directory a body video's `src` names, copied out beside the pictures so the media resolves. */
const VIDEO = 'video';

/**
 * What a picture may be, and the most one may weigh: the extension set and the byte ceiling
 * `docs/authoring.md` states, in one place so the page and the check cannot disagree. A 2400-pixel
 * screenshot shown at 640 is bytes a reader pays for and never sees, and a ceiling a command refuses
 * on is a limit rather than a wish - `test/docs.test.js` reads these numbers out of the two pages.
 */
export const IMAGE_POLICY = { types: IMAGE_TYPES, bytes: 409600 };

/** The video half of the media policy in `docs/authoring.md`. */
export const VIDEO_POLICY = { types: VIDEO_TYPES, bytes: 409600 };

/**
 * The performance budget the built site is held to, in raw bytes on disk. Raw bytes are what a
 * reader downloads before compression, so a tree that passes them passes the transfer budget too.
 * The numbers come from the 2026 performance brief: one text page stays small - HTML 25 KB, CSS
 * 40 KB, JavaScript 25 KB, fonts 100 KB, images 300 KB - and its whole transfer stays under the 500
 * KB target, with 1 MB the hard fail. The HTML cap applies to every non-article HTML page (home,
 * Work, project pages, About, Contact, 404 and the Articles index); individual article pages under
 * `articles/<slug>/index.html` are exempt from the HTML cap but still held to the transfer, image,
 * CSS, JavaScript, font, asset, origin and script rules. `test/performance-budget.test.js` holds the
 * built pages to these numbers, one self-hosted WOFF2 subset included.
 *
 * Project pages under `work/<slug>/index.html` get the dossier media allowance - 2 MB of media
 * per page and a 4 MB hard fail - while the shell pages (home, Work index, Articles index, About,
 * Contact, 404) keep the strict 300 KB image, 500 KB target and 1 MB hard fail caps.
 */
export const PERFORMANCE_BUDGETS = Object.freeze({
  html: 25 * 1024,
  css: 40 * 1024,
  js: 25 * 1024,
  fonts: 100 * 1024,
  images: 300 * 1024,
  page: 500 * 1024,
  pageHardFail: 1024 * 1024,
  projectMedia: 2 * 1024 * 1024,
  projectPageHardFail: 4 * 1024 * 1024,
  fontFiles: 1,
  flagshipJsBrotli: 220 * 1024,
  flagshipPageHardFail: 2 * 1024 * 1024,
  flagshipBaselineRaw: 6 * 1024,
});

/** The two flagship bundles, relative to `dist/`, and the entry each is built from. */
export const FLAGSHIP_BUNDLES = Object.freeze({
  'flagship/caustic.js': fileURLToPath(new URL('./flagship/caustic.js', import.meta.url)),
  'flagship/caustic-2d.js': fileURLToPath(new URL('./flagship/baseline.js', import.meta.url)),
});

/** Section 5's third route: one page rather than a directory of work, and a file the build requires. */
const ABOUT = 'about.md';

/** Section 5's fourth route, required for the same reason: the navigation links it on every page. */
const CONTACT = 'contact.md';

/**
 * The sheet every page links: a source file beside the modules, written out as `dist/styles.css`. It is
 * read from this directory rather than from `content/`, because a stylesheet is presentation and no page
 * field names it - `src/render.js` links it once and the build copies the file that link names.
 */
const STYLESHEET = fileURLToPath(new URL('./styles.css', import.meta.url));

/** The name it is served as, which is the path that link carries at the root: `/styles.css`. */
const STYLE = 'styles.css';

/** The shared shell script: `src/site.js` loaded by every page as `dist/site.js`. */
const SITE_SCRIPT = fileURLToPath(new URL('./site.js', import.meta.url));

/** The Articles search script: `src/query.js` loaded by `/articles/` as `dist/query.js`. */
const SCRIPT = fileURLToPath(new URL('./query.js', import.meta.url));

/** The path the Articles index's `<script>` carries. */
const SCRIPT_NAME = 'query.js';

/** The path every page's `<script>` carries. */
const SITE_SCRIPT_NAME = 'site.js';

/**
 * The three files a crawler reads, named where the other file names live, and written only when the build
 * was told an origin: a `<loc>` and an `<id>` are absolute or they are nothing, and `src/publish.js` says
 * so in its own words. `03-discovery/04` is where that was decided, and the line `main` prints with no
 * origin is the flag named rather than the files missing.
 */
const SITEMAP_NAME = 'sitemap.xml';
const FEED_NAME = 'feed.xml';
const ROBOTS_NAME = 'robots.txt';

/** A tree the build cannot work from: no site page, or no work to write. */
export class BuildError extends Error {
  constructor(message) {
    super(message);
    this.name = 'BuildError';
  }
}

/** A path as a message writes it: forward slashes, so Windows and Linux print the same line. */
function slash(path) {
  return path.split(sep).join('/');
}

/** Every `.md` file in one directory of the content tree, by name, so the build order is stable. */
function pages(contentRoot, kind) {
  const dir = join(contentRoot, kind);
  if (!existsSync(dir)) {
    throw new BuildError(`${slash(dir)}/: is not there, and the build writes the pages live under it`);
  }
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => ({ slug: file.replace(/\.md$/, ''), path: join(dir, file) }));
}

/** One page, read and parsed under the name a refusal will quote. */
function readPage(path) {
  return { file: slash(path), ...parseFrontMatter(readFileSync(path, 'utf8'), { file: slash(path) }) };
}

/**
 * One page that is the site rather than the work: `content/about.md` and `content/contact.md`. The
 * navigation links both routes on every page of the site, so a tree without one is refused by the path
 * that is missing instead of built into a site whose About link is a 404 the design never planned.
 */
function single(contentRoot, name) {
  const path = join(contentRoot, name);
  if (!existsSync(path)) {
    throw new BuildError(`${slash(path)}: is not there, and the navigation links its route on every page`);
  }
  return readPage(path);
}

/**
 * `content/` into `dist/`: the home page, the Work index and the project pages, then the Articles index
 * and the article pages, then the search index, and the paths written in the order they were written. The
 * JSON is built from the pages already in hand rather than read a second time, and `url()` builds each
 * entry's link, so a result and the card beside it are one address. Every page is rendered before the
 * first file is written, so a refusal costs nothing on disk. `base` is the path the site is served
 * under, and it reaches every link in every page through `url()`.
 *
 * Neither directory is optional. The Work index is every page in `content/projects/` and the Articles
 * index every page in `content/articles/`, the navigation links both routes on every page of the site,
 * and a route that answers with a 404 is worse than a build that stops and names the directory it could
 * not read. `content/about.md` and `content/contact.md` are required the same way, by the file that is
 * missing rather than by a directory, and `/404.html` is written last among the pages because it is the
 * one route with no content behind it.
 */
/**
 * One article page with the reading time its own body earns, written onto the page the build read so every
 * caller the array reaches - the home page, the Articles index, the article itself and the search index -
 * prints the one number instead of four readings of the same text. Section 11 says the measurement is the
 * build's, and this is the place the build takes it: once per page, before any renderer sees the page.
 */
function measure(page) {
  return { ...page, readingTime: readingMinutes(page.body) };
}

export function buildSite({ contentRoot = 'content', outRoot = 'dist', base = '/', origin = '', today = '' } = {}) {
  // The day this tree was written, for the routes no content file stands behind: the home page, both
  // indexes, the two benches, About and Contact. It is read once, from the caller or from the clock, so every
  // route `dist/sitemap.xml` dates shares one day and a test can name it.
  const built = today === '' ? new Date().toISOString().slice(0, 10) : today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(built)) {
    throw new BuildError(`--today was given \`${built}\`, and a day is \`YYYY-MM-DD\``);
  }
  const sitePath = join(contentRoot, SITE);
  if (!existsSync(sitePath)) {
    throw new BuildError(`${slash(sitePath)}: is not there, and no page title can carry the site name`);
  }
  const site = readPage(sitePath);
  const about = single(contentRoot, ABOUT);
  const contact = single(contentRoot, CONTACT);

  const projects = pages(contentRoot, PROJECTS).map(({ slug, path }) => ({ slug, page: readPage(path) }));
  const articles = pages(contentRoot, ARTICLES).map(({ slug, path }) => ({ slug, page: measure(readPage(path)) }));

  // The pages themselves, in the order the directories were read. Three callers want them - the
  // rendered files, the two indexes and the search index - and one array is why they cannot disagree
  // about which pages the site has or about the order it read them in.
  const work = projects.map(({ page }) => page);
  const library = articles.map(({ page }) => page);

  // The minutes are printed because a measurement nobody can read is a number a reader has to trust. One
  // line per article, in the order the directory was read, beside the files the build says it wrote.
  for (const { page } of articles) {
    console.log(`article ${page.fields.get('slug')}: ${page.readingTime} min (${wordsIn(page.body)} words)`);
  }
  const rendered = [
    {
      out: join(outRoot, 'index.html'),
      text: renderHomePage({ site, projects: work, articles: library, about, base, origin }),
    },
    {
      out: join(outRoot, 'work', 'index.html'),
      text: renderWorkPage({ site, projects: work, base, origin }),
    },
    ...projects.map(({ slug, page }) => ({
      out: join(outRoot, 'work', slug, 'index.html'),
      text: renderProjectPage(page, { site, base, projects: work, articles: library, origin }),
    })),
    {
      out: join(outRoot, 'articles', 'index.html'),
      text: renderArticlesPage({ site, articles: library, base, origin }),
    },
    ...articles.map(({ slug, page }) => ({
      out: join(outRoot, 'articles', slug, 'index.html'),
      text: renderArticlePage(page, { site, base, projects: work, articles: library, origin }),
    })),
    {
      out: join(outRoot, 'about', 'index.html'),
      text: renderAboutPage(about, { site, base, origin }),
    },
    {
      out: join(outRoot, 'contact', 'index.html'),
      text: renderContactPage(contact, { site, base, origin }),
    },
    {
      out: join(outRoot, '404.html'),
      text: renderNotFound({ site, base }),
    },
    {
      out: join(outRoot, 'flagship', 'caustic', 'index.html'),
      text: renderFlagshipPage({ arm: 'webgl', site, projects: work, base, origin }),
    },
    {
      out: join(outRoot, 'flagship', 'caustic-2d', 'index.html'),
      text: renderFlagshipPage({ arm: 'baseline', site, projects: work, base, origin }),
    },
    {
      out: join(outRoot, 'search-index.json'),
      text: `${JSON.stringify(searchIndex({ projects: work, articles: library, base }), null, 2)}\n`,
    },
    // The three files that need an absolute address. A build without an origin writes none of them, because
    // a sitemap of paths and a feed of paths are files the crawler and the reader they are written for
    // cannot use - and `main` says which flag writes them instead of leaving their absence to be noticed.
    ...(origin === ''
      ? []
      : [
          {
            out: join(outRoot, SITEMAP_NAME),
            text: sitemap({ projects: work, articles: library, base, origin, built }),
          },
          {
            out: join(outRoot, FEED_NAME),
            text: feed({ site, articles: library, base, origin }),
          },
          {
            out: join(outRoot, ROBOTS_NAME),
            text: robots({ base, origin }),
          },
        ]),
  ];

  // The pictures, checked before the first file is written: a page the renderer refused never reached
  // disk, and a picture the policy refused must not either, or `dist/` is half a site that looks built.
  checkImages(contentRoot);
  checkVideos(contentRoot);
  const bundles = bundleFlagship();

  // The base this tree was built with, as one line beside the pages: `src/serve.js` reads it to answer at the
  // path the links were written with, rather than parsing HTML to recover a value the build already knew.
  mkdirSync(outRoot, { recursive: true });
  writeFileSync(join(outRoot, BASE_SENTINEL), `${foldBase(base)}\n`);

  for (const { out, text } of rendered) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, text);
  }
  return [
    slash(join(outRoot, BASE_SENTINEL)),
    ...rendered.map(({ out }) => slash(out)),
    ...copyImages(contentRoot, outRoot),
    ...copyVideos(contentRoot, outRoot),
    ...copyStylesheet(outRoot),
    ...copyScript(outRoot),
    ...writeFlagship(outRoot, bundles),
  ];
}

/** One tree-shaken, minified bundle per arm, built once per process and reused for every build. */
let BUNDLED = null;
function bundleFlagship() {
  if (BUNDLED !== null) return BUNDLED;
  BUNDLED = {};
  for (const [name, entry] of Object.entries(FLAGSHIP_BUNDLES)) {
    const result = buildSync({
      entryPoints: [entry],
      bundle: true,
      format: 'esm',
      target: ['es2020'],
      minify: true,
      write: false,
      treeShaking: true,
      legalComments: 'none',
      charset: 'ascii',
      logLevel: 'silent',
    });
    BUNDLED[name] = result.outputFiles[0].text;
  }
  return BUNDLED;
}

/** Write the two flagship bundles under `dist/flagship/`, refusing a missing one by name. */
function writeFlagship(outRoot, bundles) {
  return Object.entries(bundles).map(([name, text]) => {
    if (typeof text !== 'string' || text === '') {
      throw new BuildError(`dist/${name}: the flagship bundle wrote no bytes, so the bench page would load nothing`);
    }
    const out = join(outRoot, name);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, text);
    return slash(out);
  });
}

/**
 * `src/styles.css` into `dist/styles.css`: the one sheet every page links, copied rather than folded into
 * the pages, so the file a reader downloads is the file this repository holds and a style change is an
 * edit to one file. A tree without it is refused by name instead of building a site that arrives plain,
 * which is the one defect this build could produce that no log would show.
 */
function copyStylesheet(outRoot) {
  if (!existsSync(STYLESHEET)) {
    throw new BuildError('src/styles.css: is not there, and every page links it');
  }
  const out = join(outRoot, STYLE);
  mkdirSync(dirname(out), { recursive: true });
  copyFileSync(STYLESHEET, out);
  return [slash(out)];
}

/**
 * `src/site.js` into `dist/site.js` and `src/query.js` into `dist/query.js`: the two scripts the site
 * serves, copied for the reason the sheet is - the files a reader's browser downloads are the files
 * this repository holds, so the shell state and search a reader runs are what a test proves. A tree
 * without either is refused by name rather than built into a page whose `<script>` is a 404, which is
 * a fault a log would not show.
 */
function copyScript(outRoot) {
  if (!existsSync(SITE_SCRIPT)) {
    throw new BuildError('src/site.js: is not there, and every page loads it');
  }
  if (!existsSync(SCRIPT)) {
    throw new BuildError('src/query.js: is not there, and the Articles index loads it');
  }
  const siteOut = join(outRoot, SITE_SCRIPT_NAME);
  const queryOut = join(outRoot, SCRIPT_NAME);
  mkdirSync(dirname(siteOut), { recursive: true });
  copyFileSync(SITE_SCRIPT, siteOut);
  copyFileSync(SCRIPT, queryOut);
  return [slash(siteOut), slash(queryOut)];
}

/**
 * The pictures the tree carries, checked against {@link IMAGE_POLICY} before a page is written: a file
 * whose extension the policy does not name, or one over its ceiling, stops the build with the path and
 * the number rather than reaching `dist/` for a reader to download. It runs in the first pass, so a
 * refusal leaves `dist/` as it was instead of half a site.
 */
function checkImages(contentRoot) {
  const from = join(contentRoot, IMAGES);
  if (!existsSync(from)) return;
  for (const entry of readdirSync(from, { recursive: true }).sort()) {
    const source = join(from, entry);
    const stats = statSync(source);
    if (!stats.isFile()) continue;
    const extension = extname(source).toLowerCase();
    if (!IMAGE_POLICY.types.includes(extension)) {
      throw new BuildError(
        `${slash(source)}: is not a picture the policy allows (${IMAGE_POLICY.types.join(', ')}), and the build copies every file in ${slash(from)}/`,
      );
    }
    if (stats.size > IMAGE_POLICY.bytes) {
      throw new BuildError(
        `${slash(source)}: weighs ${stats.size} bytes, and a picture over ${IMAGE_POLICY.bytes} (400 KiB) stops the build rather than shipping bytes nobody sees`,
      );
    }
  }
}

/**
 * The videos the tree carries, checked against {@link VIDEO_POLICY} before a page is written: a file
 * whose extension is not `mp4` or `webm`, or one over the 400 KiB ceiling, stops the build with the
 * path and the number rather than reaching `dist/` for a reader to download.
 */
function checkVideos(contentRoot) {
  const from = join(contentRoot, VIDEO);
  if (!existsSync(from)) return;
  for (const entry of readdirSync(from, { recursive: true }).sort()) {
    const source = join(from, entry);
    const stats = statSync(source);
    if (!stats.isFile()) continue;
    const extension = extname(source).toLowerCase();
    if (!VIDEO_POLICY.types.includes(extension)) {
      throw new BuildError(
        `${slash(source)}: is not a video the policy allows (${VIDEO_POLICY.types.join(', ')}), and the build copies every file in ${slash(from)}/`,
      );
    }
    if (stats.size > VIDEO_POLICY.bytes) {
      throw new BuildError(
        `${slash(source)}: weighs ${stats.size} bytes, and a video over ${VIDEO_POLICY.bytes} (400 KiB) stops the build rather than shipping bytes nobody sees`,
      );
    }
  }
}

/**
 * `content/images/` into `dist/images/`: the files a page's `images.N.path` names, in the order a
 * listing reads them, and nothing at all when the tree has no pictures. It runs after the pages are
 * written, because the pages are the refusal this build is answerable for and a missing picture is
 * the one thing a reader can see for themselves.
 */
function copyImages(contentRoot, outRoot) {
  const from = join(contentRoot, IMAGES);
  if (!existsSync(from)) return [];
  const to = join(outRoot, IMAGES);
  const copied = [];
  for (const entry of readdirSync(from, { recursive: true }).sort()) {
    const source = join(from, entry);
    if (!statSync(source).isFile()) continue;
    const out = join(to, entry);
    mkdirSync(dirname(out), { recursive: true });
    copyFileSync(source, out);
    copied.push(slash(out));
  }
  return copied;
}

/**
 * `content/video/` into `dist/video/`: the files a body `<video controls>` names, in the order a
 * listing reads them, and nothing at all when the tree has no video.
 */
function copyVideos(contentRoot, outRoot) {
  const from = join(contentRoot, VIDEO);
  if (!existsSync(from)) return [];
  const to = join(outRoot, VIDEO);
  const copied = [];
  for (const entry of readdirSync(from, { recursive: true }).sort()) {
    const source = join(from, entry);
    if (!statSync(source).isFile()) continue;
    const out = join(to, entry);
    mkdirSync(dirname(out), { recursive: true });
    copyFileSync(source, out);
    copied.push(slash(out));
  }
  return copied;
}

/**
 * The command's arguments: the one flag it takes is `--base`, the path the site is served under, in
 * the form a shell hands over - `--base /seven-lynx-dot-com/` or `--base=/seven-lynx-dot-com/`. A
 * flag the command does not have is refused rather than ignored, because a build that quietly drops
 * `--bsae` writes the wrong links and says it worked.
 *
 * `--origin` is the second, and it is the other half of an address: the base says the path, and the
 * origin says the scheme and the host, so `https://seven-lynx.github.io` and `/seven-lynx-dot-com/`
 * together are where the site is. It is refused unless it is one of those two schemes and a host with
 * no path, because a sitemap `<loc>` built from a half-address is a file a crawler cannot use.
 */
export function parseArgs(argv = []) {
  const args = { base: '/', origin: '' };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--base') {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new BuildError('--base: nothing follows it, and the flag takes the path the site is served under');
      }
      args.base = value;
      index += 1;
      continue;
    }
    if (arg.startsWith('--base=')) {
      args.base = arg.slice('--base='.length);
      continue;
    }
    if (arg === '--origin') {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new BuildError(
          '--origin: nothing follows it, and the flag takes the scheme and the host the site is served from',
        );
      }
      args.origin = origin(value);
      index += 1;
      continue;
    }
    if (arg.startsWith('--origin=')) {
      args.origin = origin(arg.slice('--origin='.length));
      continue;
    }
    throw new BuildError(`${arg}: is not an argument this command takes, and --base and --origin are the two it has`);
  }
  return args;
}

/**
 * One `--origin` value, or a refusal saying what an origin is. The rule is `src/publish.js`'s, exported
 * from there because that module is what needs an absolute address; this is the flag refusing in the
 * command's own words rather than letting a value through to a file that cannot use it.
 */
function origin(value) {
  if (!ORIGIN.test(String(value ?? ''))) {
    throw new BuildError(
      `${value}: is not an origin, and the flag takes a scheme and a host with no path - \`--origin https://seven-lynx.github.io\``,
    );
  }
  return value;
}

/**
 * The base as one path with a slash at each end, the shape `src/render.js`'s `url()` folds it into: `''` and
 * `/` are the root, and `seven-lynx-dot-com` is `/seven-lynx-dot-com/`. The sentinel records this fold so a
 * preview reads back exactly the prefix the links were written with.
 */
function foldBase(base) {
  const value = String(base ?? '').trim();
  if (value === '' || value === '/') return '/';
  const lead = value.startsWith('/') ? value : `/${value}`;
  return lead.endsWith('/') ? lead : `${lead}/`;
}

/**
 * The command: build the tree it is run in - `content/` and `dist/` from the working directory,
 * which is where `node src/build.js` is run - print each file, then the count. `log` is a seam, so
 * what the command says is provable without reading a console. `origin` is the second half of the
 * site's address and it is optional: with one, the build also writes the sitemap, the feed and
 * `robots.txt`; without one it prints the line naming the flag, because three files of paths are three
 * files the reader they exist for cannot use.
 */
export function main({ contentRoot = 'content', outRoot = 'dist', base = '/', origin = '', log = console.log } = {}) {
  const written = buildSite({ contentRoot, outRoot, base, origin });
  if (origin === '') {
    log(
      `${SITEMAP_NAME}, ${FEED_NAME}, ${ROBOTS_NAME}: not written, and --origin is the flag that makes their addresses absolute`,
    );
  }
  for (const file of written) log(file);
  log(`${written.length} file${written.length === 1 ? '' : 's'} written to ${slash(outRoot)}`);
  return written;
}

/** Run as a command, not imported: the name in `content/projects/` is the URL, and a refusal is one line. */
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(parseArgs(process.argv.slice(2)));
  } catch (error) {
    console.error(`build: ${error.message}`);
    process.exitCode = 1;
  }
}
