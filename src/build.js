// One tree in, one tree out. `buildSite` reads `content/`, writes `dist/` and returns the files it
// wrote, because `docs/plan.md` section 12 says the command prints what it wrote and a build that
// says nothing is a build nobody can check.
//
// What is built today, and what is still owed. `dist/index.html`, the home page, rendered by
// `renderHomePage`; `dist/work/index.html`, the Work index, rendered by `renderWorkPage`; one
// `dist/work/<slug>/index.html` per page in `content/projects/`, rendered by `renderProjectPage`;
// `dist/guides/index.html`, the Guides index, rendered by `renderGuidesPage`; one
// `dist/guides/<slug>/index.html` per page in `content/guides/`, rendered by `renderGuidePage`; and
// `dist/images/`, copied from `content/images/`, because a figure whose `src` names a file the site
// does not serve is a picture that 404s. Both directories are required: the navigation links `/work/`
// and `/guides/` on every page, and a route that answers with a 404 is worse than a build that stops
// and says which directory is missing. The about page and the 404 arrive with `02-pages/05`, and the
// stylesheet with `02-pages/06`.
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
import { dirname, join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

import { parseFrontMatter } from './frontmatter.js';
import { renderGuidePage, renderGuidesPage, renderHomePage, renderProjectPage, renderWorkPage } from './render.js';

/** The site's own page, which every page title carries the name of. */
const SITE = 'site.md';

/** The directory the work is read from: one page per file, and the strip the home page selects from. */
const PROJECTS = 'projects';

/** The directory the guides are read from: one page per file, and the index that lists them all. */
const GUIDES = 'guides';

/** The directory a page's `images.N.path` names, copied out with the pages so the figures resolve. */
const IMAGES = 'images';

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
 * `content/` into `dist/`: the home page, the Work index and the project pages, then the Guides index
 * and the guide pages, and the paths written in the order they were written. Every page is rendered
 * before the first file is written, so a refusal costs nothing on disk. `base` is the path the site is
 * served under, and it reaches every link in every page through `url()`.
 *
 * Neither directory is optional. The Work index is every page in `content/projects/` and the Guides
 * index every page in `content/guides/`, the navigation links both routes on every page of the site,
 * and a route that answers with a 404 is worse than a build that stops and names the directory it could
 * not read.
 */
export function buildSite({ contentRoot = 'content', outRoot = 'dist', base = '/' } = {}) {
  const sitePath = join(contentRoot, SITE);
  if (!existsSync(sitePath)) {
    throw new BuildError(`${slash(sitePath)}: is not there, and no page title can carry the site name`);
  }
  const site = readPage(sitePath);

  const projects = pages(contentRoot, PROJECTS).map(({ slug, path }) => ({ slug, page: readPage(path) }));
  const guides = pages(contentRoot, GUIDES).map(({ slug, path }) => ({ slug, page: readPage(path) }));

  const rendered = [
    {
      out: join(outRoot, 'index.html'),
      html: renderHomePage({ site, projects: projects.map(({ page }) => page), guides: guides.map(({ page }) => page), base }),
    },
    {
      out: join(outRoot, 'work', 'index.html'),
      html: renderWorkPage({ site, projects: projects.map(({ page }) => page), base }),
    },
    ...projects.map(({ slug, page }) => ({
      out: join(outRoot, 'work', slug, 'index.html'),
      html: renderProjectPage(page, { site, base }),
    })),
    {
      out: join(outRoot, 'guides', 'index.html'),
      html: renderGuidesPage({ site, guides: guides.map(({ page }) => page), base }),
    },
    ...guides.map(({ slug, page }) => ({
      out: join(outRoot, 'guides', slug, 'index.html'),
      html: renderGuidePage(page, { site, base }),
    })),
  ];

  for (const { out, html } of rendered) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, html);
  }
  return [...rendered.map(({ out }) => slash(out)), ...copyImages(contentRoot, outRoot)];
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
 * The command's arguments: the one flag it takes is `--base`, the path the site is served under, in
 * the form a shell hands over - `--base /seven-lynx-dot-com/` or `--base=/seven-lynx-dot-com/`. A
 * flag the command does not have is refused rather than ignored, because a build that quietly drops
 * `--bsae` writes the wrong links and says it worked.
 */
export function parseArgs(argv = []) {
  const args = { base: '/' };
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
    throw new BuildError(`${arg}: is not an argument this command takes, and --base is the one it has`);
  }
  return args;
}

/**
 * The command: build the tree it is run in - `content/` and `dist/` from the working directory,
 * which is where `node src/build.js` is run - print each file, then the count. `log` is a seam, so
 * what the command says is provable without reading a console.
 */
export function main({ contentRoot = 'content', outRoot = 'dist', base = '/', log = console.log } = {}) {
  const written = buildSite({ contentRoot, outRoot, base });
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
