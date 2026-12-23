// `19-research-enhancements/01`: a performance budget gate for what the build writes. The budgets
// are in `src/build.js` beside the image and video policies, and this file proves them against a
// temp tree the build produces, not against `dist/` on this machine: a gate that depends on a build
// somebody ran by hand is a gate that goes green when the tree is unbuilt.
//
// What the gate holds: every non-article HTML page under 25 KB, the single CSS sheet under 40 KB, the
// two scripts together under 25 KB (site.js and query.js each under 13 KB raw), fonts under 100 KB
// and at most one self-hosted WOFF2, images per page
// under 300 KB, and a page's whole transfer under the 500 KB target with 1 MB the hard fail. An
// individual article page under `articles/<slug>/index.html` is exempt from the HTML cap, while the
// Articles index at `articles/index.html` stays under it; article pages keep the transfer, image,
// asset, origin and script rules. It also holds the rules the budgets assume - every image carries
// `width` and `height`, no resource is fetched from another origin, every page loads the shared
// `site.js`, and only the Articles index loads the `query.js` search script, so a text page reads
// without the search script.
//
// Every cap is seen red on a fixture before it is trusted. A fixture is built once per test in a
// temporary directory and removed again, and the last test builds the tracked `content/` into a
// temporary directory so the site a reader gets is the site the budgets describe.

import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync } from 'node:zlib';

import { PERFORMANCE_BUDGETS, buildSite } from '../src/build.js';

const CONTENT = fileURLToPath(new URL('../content/', import.meta.url));

const KB = 1024;

const FONTS = new Set(['.woff2', '.woff', '.ttf', '.otf']);
const IMAGES = new Set(['.webp', '.avif', '.png', '.jpg', '.jpeg', '.gif', '.svg']);
const VIDEOS = new Set(['.mp4', '.webm']);

/** Bytes a budget names, as a sentence writes it. */
const kb = (bytes) => `${Math.round(bytes / KB)} KB`;

/** A path as the build reports it, so a fixture and a message are compared in one alphabet. */
const slash = (path) => path.split(sep).join('/');

/** One page as the parser reads it: flat front matter, a blank line, then the body. */
function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return `${lines.join('\n')}\n`;
}

const SITE = page([
  ['title', 'seven-lynx'],
  ['summary', 'Software and articles, presented equally well.'],
]);

function project(slug, featured = 'false', fields = []) {
  return page(
    [
      ['title', `"${slug}"`],
      ['slug', `"${slug}"`],
      ['summary', `"One sentence about ${slug}."`],
      ['status', '"in-development"'],
      ['type', '"cli"'],
      ['featured', `"${featured}"`],
      ['tags', '[cli]'],
      ['links.repository', `"https://github.com/seven-lynx/${slug}"`],
      ...fields,
    ],
    `## Overview\n\n${slug} is one page.`,
  );
}

function article(slug, body) {
  return page(
    [
      ['title', `"${slug}"`],
      ['slug', `"${slug}"`],
      ['summary', `"One sentence about ${slug}."`],
      ['published', '"2026-12-04"'],
      ['featured', '"false"'],
      ['tags', '[workflow]'],
      ['reading_time', '"4"'],
      ['table_of_contents', '"false"'],
    ],
    body ?? `## Overview\n\n${slug} is an article.\n\n## Setup\n\nRun it.`,
  );
}

function prose(title, summary, links = [], body = '') {
  return page(
    [
      ['title', `"${title}"`],
      ['summary', `"${summary}"`],
      ...links.map(([key, value]) => [key, `"${value}"`]),
    ],
    body === '' ? `## ${title}\n\nOne paragraph about ${title}.` : body,
  );
}

/** A content tree in a temporary directory: `{ 'content/site.md': '...' }` and nothing else. */
function tree(files) {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-budget-'));
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  return root;
}

/**
 * The smallest whole site, with one picture a page names so the image budget is exercised and
 * `width`/`height` are present the way the gate asks: raw HTML, because the renderer's own figure
 * helpers do not carry dimensions yet and that gap is a note against this step, not this fixture's.
 */
function fixture({ imageBytes = 16 * KB, images = 1, articleBody = '', aboutBody = '', projectPictureBytes = 0, projectPictures = 3 } = {}) {
  const files = {
    'content/site.md': SITE,
    'content/about.md': prose('About', 'One sentence about the person behind the work.', [], aboutBody),
    'content/contact.md': prose('Contact', 'Email is the fastest way to reach me.', [
      ['links.email', 'mailto:seven@example.com'],
    ]),
    'content/projects/calotype.md': project('calotype', 'true'),
    'content/articles/one-step-one-commit.md': article('one-step-one-commit'),
  };
  if (projectPictureBytes > 0) {
    const fields = [];
    for (let index = 1; index <= projectPictures; index += 1) {
      fields.push([`images.${index}.path`, `"images/hero-${index}.webp"`]);
      fields.push([`images.${index}.alt`, `"Project picture ${index}."`]);
      files[`content/images/hero-${index}.webp`] = Buffer.alloc(projectPictureBytes, 1);
    }
    files['content/projects/calotype.md'] = project('calotype', 'true', fields);
  }
  if (articleBody !== '') {
    files['content/articles/one-step-one-commit.md'] = article('one-step-one-commit', articleBody);
  }
  if (imageBytes > 0) {
    const tags = Array.from(
      { length: images },
      (_, index) =>
        `<img src="/images/pic-${index}.webp" width="640" height="360" alt="Picture ${index}">`,
    ).join('\n\n');
    files['content/articles/one-step-one-commit.md'] = article(
      'one-step-one-commit',
      `## Overview\n\nWords.\n\n${tags}`,
    );
    for (let index = 0; index < images; index += 1) {
      files[`content/images/pic-${index}.webp`] = Buffer.alloc(imageBytes, 1);
    }
  }
  return tree(files);
}

/**
 * One asset reference as a dist-relative path, or null when it is not a local file this dist holds.
 * A `#fragment` or `?query` is dropped, and the leading site path is removed so `/styles.css`,
 * `./styles.css` and `styles.css` are one key.
 */
function assetKey(reference, base = '/') {
  const clean = String(reference).split('#')[0].split('?')[0].trim();
  if (clean === '' || clean.endsWith('/')) return null;
  let path = clean;
  if (base !== '/' && path.startsWith(base)) path = path.slice(base.length);
  path = path.replace(/^\.?\//, '');
  return path === '' ? null : path;
}

/** Whether a reference leaves this origin: a scheme or a protocol-relative host. */
const external = (reference) => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(reference);

/**
 * An individual article page: `articles/<slug>/index.html`. The HTML cap exempts these pages, while
 * the Articles index at `articles/index.html` and every other page stay under it.
 */
const ARTICLE_PAGE = /^articles\/[^/]+\/index\.html$/;

/**
 * One project page: `work/<slug>/index.html`, which gets the dossier media allowance rather than the
 * shell caps. The Work index at `work/index.html` is a shell page and stays under the strict budgets.
 */
const PROJECT_PAGE = /^work\/[^/]+\/index\.html$/;

/** The two flagship bench routes, each with the one arm bundle it may load. */
const FLAGSHIP_PAGE = /^flagship\/(?:caustic|caustic-2d)\/index\.html$/;
const FLAGSHIP_SCRIPT_FOR_PAGE = Object.freeze({
  'flagship/caustic/index.html': 'flagship/caustic.js',
  'flagship/caustic-2d/index.html': 'flagship/caustic-2d.js',
});
const FLAGSHIP_SCRIPTS = new Set(Object.values(FLAGSHIP_SCRIPT_FOR_PAGE));

/**
 * Walk one built dist and report every budget and rule it breaks. The asset categories are the
 * budgets' own: `.html` per file for every page except individual article pages under
 * `articles/<slug>/index.html`, which are exempt from the HTML cap and still held to every transfer,
 * image, asset, origin and script rule; CSS and JavaScript summed across the tree because section 6
 * names one sheet and one script; fonts summed across the tree; images per page from the pictures
 * that page references; and a page's total from its HTML plus every local file it needs to render,
 * including the search index the Articles index script fetches.
 *
 * The rules beside the numbers: a font is WOFF2 and only one is self-hosted; every `<img>` carries
 * `width` and `height`; no page or stylesheet fetches another origin; and only the Articles index
 * loads the search script.
 */
export function audit(distRoot, budgets = PERFORMANCE_BUDGETS, base = '/') {
  const files = new Map();
  for (const entry of readdirSync(distRoot, { recursive: true }).sort()) {
    const full = join(distRoot, entry);
    if (!statSync(full).isFile()) continue;
    files.set(slash(entry), { full, bytes: statSync(full).size });
  }

  const violations = [];
  const pages = [];
  const fontFiles = [];
  const compressed = new Map();
  let cssBytes = 0;
  let jsBytes = 0;
  let fontBytes = 0;
  const brotliOf = (rel) => {
    if (!compressed.has(rel)) compressed.set(rel, brotliCompressSync(readFileSync(files.get(rel).full)).length);
    return compressed.get(rel);
  };
  for (const [rel, info] of files) {
    const extension = extname(rel).toLowerCase();
    if (extension === '.css') cssBytes += info.bytes;
    else if (extension === '.js') {
      // The flagship arm bundles ride their own route budget and are held out of the 25 KB shell sum.
      if (!FLAGSHIP_SCRIPTS.has(rel)) jsBytes += info.bytes;
    } else if (FONTS.has(extension)) {
      fontBytes += info.bytes;
      fontFiles.push(rel);
    }
  }
  for (const rel of FLAGSHIP_SCRIPTS) {
    if (!files.has(rel)) continue;
    if (rel === 'flagship/caustic-2d.js' && files.get(rel).bytes > budgets.flagshipBaselineRaw) {
      violations.push(
        `${rel}: weighs ${files.get(rel).bytes} bytes, over the ${kb(budgets.flagshipBaselineRaw)} 2D baseline allowance`,
      );
    }
  }

  if (cssBytes > budgets.css) {
    violations.push(`CSS weighs ${cssBytes} bytes across ${[...files].filter(([rel]) => extname(rel).toLowerCase() === '.css').length} file(s), over the ${kb(budgets.css)} budget`);
  }
  if (jsBytes > budgets.js) {
    violations.push(`JavaScript weighs ${jsBytes} bytes, over the ${kb(budgets.js)} budget`);
  }
  if (fontBytes > budgets.fonts) {
    violations.push(`fonts weigh ${fontBytes} bytes, over the ${kb(budgets.fonts)} budget`);
  }
  if (fontFiles.length > budgets.fontFiles) {
    violations.push(`${fontFiles.length} font files are shipped (${fontFiles.join(', ')}), and the budget keeps ${budgets.fontFiles} self-hosted subset`);
  }
  for (const rel of fontFiles) {
    if (extname(rel).toLowerCase() !== '.woff2') {
      violations.push(`${rel}: is not WOFF2, and the budget ships only a WOFF2 subset`);
    }
  }

  for (const [rel, info] of files) {
    if (extname(rel).toLowerCase() !== '.html') continue;
    const html = readFileSync(info.full, 'utf8');

    if (!ARTICLE_PAGE.test(rel) && info.bytes > budgets.html) {
      violations.push(`${rel}: ${info.bytes} bytes of HTML, over the ${kb(budgets.html)} budget`);
    }

    const assets = new Set();
    for (const match of html.matchAll(/<(link|script|img|video|source)\b[^>]*>/gi)) {
      const tag = match[0];
      const name = match[1].toLowerCase();
      if (name === 'link' && !/\brel="(?:stylesheet|preload|icon|modulepreload)"/i.test(tag)) continue;
      for (const attr of tag.matchAll(/\b(src|href|poster)="([^"]*)"/gi)) {
        const value = attr[2];
        if (external(value)) {
          violations.push(`${rel}: fetches ${value} from another origin, and the budget allows no third-party request`);
          continue;
        }
        const key = assetKey(value, base);
        if (key !== null && files.has(key)) assets.add(key);
      }
    }
    for (const key of [...assets]) {
      if (extname(key).toLowerCase() !== '.css') continue;
      const css = readFileSync(files.get(key).full, 'utf8');
      for (const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
        const value = match[1].trim();
        if (value.startsWith('data:')) continue;
        if (external(value)) {
          violations.push(`${key}: fetches ${value} from another origin, and the budget allows no third-party request`);
          continue;
        }
        const referenced = assetKey(value, base);
        if (referenced !== null && files.has(referenced)) assets.add(referenced);
      }
    }

    const byType = { css: 0, js: 0, fonts: 0, images: 0, videos: 0, other: 0 };
    for (const key of assets) {
      const extension = extname(key).toLowerCase();
      const bytes = files.get(key).bytes;
      if (extension === '.css') byType.css += bytes;
      else if (extension === '.js') byType.js += bytes;
      else if (FONTS.has(extension)) byType.fonts += bytes;
      else if (IMAGES.has(extension)) byType.images += bytes;
      else if (VIDEOS.has(extension)) byType.videos += bytes;
      else byType.other += bytes;
    }
    const usesSearch = [...assets].some((key) => key.endsWith('query.js'));
    if (usesSearch && files.has('search-index.json')) {
      byType.other += files.get('search-index.json').bytes;
    }

    const isProject = PROJECT_PAGE.test(rel);
    const isFlagship = FLAGSHIP_PAGE.test(rel);
    const pageBytes = info.bytes + byType.css + byType.js + byType.fonts + byType.images + byType.videos + byType.other;
    if (isFlagship) {
      const scripts = [...assets].filter((key) => extname(key).toLowerCase() === '.js');
      const flagshipBrotli = scripts.reduce((sum, key) => sum + brotliOf(key), 0);
      if (flagshipBrotli > budgets.flagshipJsBrotli) {
        violations.push(
          `${rel}: JS weighs ${flagshipBrotli} bytes brotli, over the ${kb(budgets.flagshipJsBrotli)} flagship budget`,
        );
      }
      if (pageBytes > budgets.flagshipPageHardFail) {
        violations.push(
          `${rel}: ${pageBytes} bytes of page assets, over the ${kb(budgets.flagshipPageHardFail)} flagship page hard fail`,
        );
      }
    } else if (isProject) {
      const media = byType.images + byType.videos;
      if (media > budgets.projectMedia) {
        violations.push(
          `${rel}: media weighs ${media} bytes, over the ${kb(budgets.projectMedia)} project-page media allowance`,
        );
      }
      if (pageBytes > budgets.projectPageHardFail) {
        violations.push(
          `${rel}: ${pageBytes} bytes of page assets, over the ${kb(budgets.projectPageHardFail)} project-page hard fail`,
        );
      }
    } else {
      if (byType.images > budgets.images) {
        violations.push(`${rel}: images weigh ${byType.images} bytes, over the ${kb(budgets.images)} budget per page`);
      }
      if (pageBytes > budgets.pageHardFail) {
        violations.push(`${rel}: ${pageBytes} bytes of page assets, over the ${kb(budgets.pageHardFail)} hard fail`);
      } else if (pageBytes > budgets.page) {
        violations.push(`${rel}: ${pageBytes} bytes of page assets, over the ${kb(budgets.page)} target`);
      }
    }

    for (const img of html.matchAll(/<img\b[^>]*>/gi)) {
      if (!/\bwidth="\d+"/i.test(img[0]) || !/\bheight="\d+"/i.test(img[0])) {
        violations.push(`${rel}: an <img> carries no width/height (${img[0].slice(0, 70)})`);
      }
    }

    for (const script of html.matchAll(/<script\b[^>]*>/gi)) {
      const src = /\bsrc="([^"]*)"/i.exec(script[0])?.[1] ?? '';
      const key = assetKey(src, base);
      if (key === 'site.js') continue;
      if (key === 'query.js' && rel === 'articles/index.html') continue;
      if (FLAGSHIP_SCRIPT_FOR_PAGE[rel] === key) continue;
      violations.push(
        `${rel}: loads ${src === '' ? 'an inline script' : src}, and only site.js, the Articles index query.js and the flagship route's own bundle are served`,
      );
    }

    pages.push({ path: rel, bytes: pageBytes });
  }

  const flagshipBrotli = Object.fromEntries([...FLAGSHIP_SCRIPTS].filter((rel) => files.has(rel)).map((rel) => [rel, brotliOf(rel)]));
  return { violations, pages, totals: { css: cssBytes, js: jsBytes, fonts: fontBytes, flagshipBrotli } };
}

/** Build a fixture and return the dist path and its temporary root. */
function built(options = {}) {
  const root = fixture(options);
  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  buildSite({ contentRoot, outRoot });
  return { root, contentRoot, outRoot };
}

test('the built fixture passes every performance budget', (t) => {
  const { root, outRoot } = built();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = audit(outRoot);
  assert.deepEqual(result.violations, [], 'a small built site broke a performance budget');
  assert.ok(result.pages.length > 0, 'the audit found no built HTML pages, so nothing was measured');
  assert.ok(
    result.pages.filter(({ path }) => !FLAGSHIP_PAGE.test(path)).every(({ bytes }) => bytes < PERFORMANCE_BUDGETS.page),
    'a fixture shell page is already over the 500 KB target, so the fixture is not a small site',
  );
});

test('a project page gets the 2 MB media allowance while shell pages keep their strict caps', (t) => {
  assert.equal(
    PERFORMANCE_BUDGETS.projectMedia,
    2 * 1024 * 1024,
    'the project-page media allowance is not 2 MB',
  );
  assert.equal(
    PERFORMANCE_BUDGETS.projectPageHardFail,
    4 * 1024 * 1024,
    'the project-page hard fail is not 4 MB',
  );

  const { root, outRoot } = built({ projectPictureBytes: 250 * KB });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(
    audit(outRoot).violations,
    [],
    'a 350 KB project hero broke a project-page budget or the shell caps',
  );

  const loweredMedia = audit(outRoot, { ...PERFORMANCE_BUDGETS, projectMedia: 1 * KB }).violations;
  assert.ok(
    loweredMedia.some((line) => /^work\/calotype\/index\.html: media weighs .* over the 1 KB project-page media allowance/.test(line)),
    'lowering the project media allowance did not flag the project page',
  );
  assert.ok(
    !loweredMedia.some((line) => line.startsWith('work/index.html: media weighs')),
    'the Work index was treated as a project page instead of a shell page',
  );

  const loweredHard = audit(outRoot, { ...PERFORMANCE_BUDGETS, projectPageHardFail: 1 * KB }).violations;
  assert.ok(
    loweredHard.some((line) => /^work\/calotype\/index\.html: .*project-page hard fail/.test(line)),
    'lowering the project hard fail did not flag the project page',
  );

  const loweredShellImages = audit(outRoot, { ...PERFORMANCE_BUDGETS, images: 1 * KB }).violations;
  assert.ok(
    loweredShellImages.some((line) => /^articles\/one-step-one-commit\/index\.html: images weigh/.test(line)),
    'the shell image cap no longer applies to an article page',
  );
  assert.ok(
    !loweredShellImages.some((line) => line.startsWith('work/calotype/index.html: images weigh')),
    'the shell image cap was applied to a project page',
  );
});

test('a shell page over the strict image cap still fails while a project page does not', (t) => {
  const { root, outRoot } = built({ imageBytes: 350 * KB });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const violations = audit(outRoot).violations;
  assert.ok(
    violations.some((line) => /^articles\/one-step-one-commit\/index\.html: images weigh .* over the 300 KB budget per page/.test(line)),
    'a shell article page with a 350 KB image passed the strict 300 KB cap',
  );
});

test('every cap is enforced when it is lowered in the fixture', (t) => {
  const { root, outRoot } = built();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const cases = [
    ['html', /HTML, over the 1 KB budget/],
    ['css', /CSS weighs .* over the 1 KB budget/],
    ['js', /JavaScript weighs .* over the 1 KB budget/],
    ['images', /images weigh .* over the 1 KB budget per page/],
    ['page', /of page assets, over the 1 KB target/],
    ['pageHardFail', /of page assets, over the 1 KB hard fail/],
  ];
  for (const [cap, pattern] of cases) {
    const lowered = { ...PERFORMANCE_BUDGETS, [cap]: 1 * KB };
    const { violations } = audit(outRoot, lowered);
    const matches = violations.filter((line) => pattern.test(line));
    assert.ok(
      matches.length > 0,
      `lowering the ${cap} cap to 1 KB did not fail the fixture; got: ${violations.join(' | ') || 'nothing'}`,
    );
    if (cap === 'html') {
      assert.ok(
        matches.every((line) => !ARTICLE_PAGE.test(line.split(':')[0])),
        `lowering the html cap to 1 KB flagged an exempt article page; got: ${matches.join(' | ')}`,
      );
    }
  }
});

test('the gate refuses an oversized non-article HTML page, image and total transfer in a fixture', (t) => {
  const bigHtml = fixture({
    imageBytes: 0,
    aboutBody: `## About\n\n${'word '.repeat(5200)}`,
  });
  t.after(() => rmSync(bigHtml, { recursive: true, force: true }));
  buildSite({ contentRoot: join(bigHtml, 'content'), outRoot: join(bigHtml, 'dist') });
  const htmlViolations = audit(join(bigHtml, 'dist')).violations;
  assert.ok(
    htmlViolations.some(
      (line) => line.startsWith('about/index.html:') && /bytes of HTML, over the 25 KB budget/.test(line),
    ),
    'a non-article page over the 25 KB HTML cap passed the gate',
  );

  const bigImage = fixture({ imageBytes: 350 * KB, images: 1 });
  t.after(() => rmSync(bigImage, { recursive: true, force: true }));
  buildSite({ contentRoot: join(bigImage, 'content'), outRoot: join(bigImage, 'dist') });
  const imageViolations = audit(join(bigImage, 'dist')).violations;
  assert.ok(
    imageViolations.some((line) => /images weigh .* over the 300 KB budget per page/.test(line)),
    'a page with 350 KB of images passed the 300 KB image cap',
  );

  const huge = fixture({ imageBytes: 380 * KB, images: 3 });
  t.after(() => rmSync(huge, { recursive: true, force: true }));
  buildSite({ contentRoot: join(huge, 'content'), outRoot: join(huge, 'dist') });
  const hugeViolations = audit(join(huge, 'dist')).violations;
  assert.ok(
    hugeViolations.some((line) => /over the 1024 KB hard fail/.test(line)),
    'a page over the 1 MB hard fail passed the gate',
  );
});

test('an article page over the HTML cap passes while its transfer budget still applies', (t) => {
  const bigArticle = fixture({
    imageBytes: 0,
    articleBody: `## Overview\n\n${'word '.repeat(5200)}`,
  });
  t.after(() => rmSync(bigArticle, { recursive: true, force: true }));
  buildSite({ contentRoot: join(bigArticle, 'content'), outRoot: join(bigArticle, 'dist') });
  const articleFile = join(bigArticle, 'dist', 'articles', 'one-step-one-commit', 'index.html');
  assert.ok(
    statSync(articleFile).size > PERFORMANCE_BUDGETS.html,
    'the fixture article page is not over the 25 KB HTML cap, so the test proves nothing',
  );
  const articleResult = audit(join(bigArticle, 'dist'));
  assert.deepEqual(
    articleResult.violations,
    [],
    'an article page over the 25 KB HTML cap failed the audit',
  );
  assert.ok(
    articleResult.pages.some(
      ({ path, bytes }) =>
        path === 'articles/one-step-one-commit/index.html' && bytes > PERFORMANCE_BUDGETS.html,
    ),
    'the audit did not measure the oversized article page',
  );

  const heavyArticle = fixture({
    imageBytes: 0,
    articleBody: `## Overview\n\n${'word '.repeat(110000)}`,
  });
  t.after(() => rmSync(heavyArticle, { recursive: true, force: true }));
  buildSite({ contentRoot: join(heavyArticle, 'content'), outRoot: join(heavyArticle, 'dist') });
  const heavyFile = join(heavyArticle, 'dist', 'articles', 'one-step-one-commit', 'index.html');
  const heavyBytes = statSync(heavyFile).size;
  assert.ok(
    heavyBytes > PERFORMANCE_BUDGETS.page && heavyBytes < PERFORMANCE_BUDGETS.pageHardFail,
    'the fixture article page is not between the 500 KB target and the 1 MB hard fail',
  );
  const heavyViolations = audit(join(heavyArticle, 'dist')).violations;
  assert.ok(
    heavyViolations.some(
      (line) =>
        line.startsWith('articles/one-step-one-commit/index.html:') &&
        /over the 500 KB target/.test(line),
    ),
    'an article page over the 500 KB transfer target passed the audit',
  );
});

test('fonts are one self-hosted WOFF2 subset under 100 KB, and the cap is seen red', (t) => {
  const { root, outRoot } = built();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const fonts = join(outRoot, 'fonts');
  mkdirSync(fonts, { recursive: true });
  writeFileSync(join(fonts, 'body.woff2'), Buffer.alloc(40 * KB, 7));
  assert.deepEqual(audit(outRoot).violations, [], 'one 40 KB WOFF2 subset broke the font budget');

  const lowered = audit(outRoot, { ...PERFORMANCE_BUDGETS, fonts: 1 * KB });
  assert.ok(
    lowered.violations.some((line) => /fonts weigh .* over the 1 KB budget/.test(line)),
    'lowering the font cap to 1 KB did not fail the fixture',
  );

  writeFileSync(join(fonts, 'body.woff'), Buffer.alloc(1 * KB, 7));
  const wrongFormat = audit(outRoot).violations;
  assert.ok(
    wrongFormat.some((line) => /is not WOFF2/.test(line)),
    'a WOFF font passed a gate that ships only WOFF2',
  );
  rmSync(join(fonts, 'body.woff'));
  writeFileSync(join(fonts, 'second.woff2'), Buffer.alloc(1 * KB, 7));
  const twoFonts = audit(outRoot).violations;
  assert.ok(
    twoFonts.some((line) => /2 font files are shipped/.test(line)),
    'a second font file passed a budget that keeps one self-hosted subset',
  );
});

test('every image has width and height, every page loads site.js, and only the Articles index loads query.js', (t) => {
  const { root, outRoot } = built();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = audit(outRoot);
  assert.deepEqual(result.violations, [], 'the fixture itself does not meet the image and script rules');

  const articlePath = join(outRoot, 'articles', 'one-step-one-commit', 'index.html');
  const html = readFileSync(articlePath, 'utf8');
  assert.ok(
    html.includes('<script type="module" src="/site.js"></script>'),
    'an article page lost the shared shell script every page carries',
  );
  assert.ok(
    !/<script\b[^>]*src="[^"]*query\.js"/i.test(html),
    'an article page loads the Articles-only search script',
  );
  const index = readFileSync(join(outRoot, 'articles', 'index.html'), 'utf8');
  assert.ok(index.includes('src="/site.js"'), 'the Articles index lost the shared shell script');
  assert.ok(index.includes('src="/query.js"'), 'the Articles index lost the search script');

  writeFileSync(articlePath, html.replace(' width="640"', ''));
  const missing = audit(outRoot).violations;
  assert.ok(
    missing.some((line) => /carries no width\/height/.test(line)),
    'an image without width/height passed the gate',
  );
});

test('the two client scripts fit their named raw byte budgets, and the doc states them', () => {
  const site = readFileSync(new URL('../src/site.js', import.meta.url), 'utf8');
  const query = readFileSync(new URL('../src/query.js', import.meta.url), 'utf8');
  const siteBytes = Buffer.byteLength(site, 'utf8');
  const queryBytes = Buffer.byteLength(query, 'utf8');
  assert.ok(siteBytes <= 13 * 1024, `src/site.js is ${siteBytes} bytes, over its 13 KB raw budget`);
  assert.ok(queryBytes <= 13 * 1024, `src/query.js is ${queryBytes} bytes, over its 13 KB raw budget`);
  assert.ok(siteBytes + queryBytes <= 25 * 1024, `the two scripts weigh ${siteBytes + queryBytes} bytes, over the 25 KB combined budget`);
  const doc = readFileSync(new URL('../docs/modern-surface.md', import.meta.url), 'utf8');
  assert.match(doc, /at most 13 KB raw/, 'docs/modern-surface.md does not state the 13 KB per-script ceiling');
  assert.match(doc, /\*\*25 KB\*\*/, 'docs/modern-surface.md does not state the 25 KB combined ceiling');
});

test('the tracked content builds under every performance budget', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-budget-site-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const outRoot = join(root, 'dist');
  buildSite({ contentRoot: CONTENT, outRoot });

  const result = audit(outRoot);
  assert.deepEqual(result.violations, [], 'the site the tracked content builds broke a performance budget');
  assert.ok(
    result.pages.length >= 10,
    `the audit measured ${result.pages.length} page(s), and the tracked site has more than that`,
  );
});

test('the flagship routes load only their own bundle and both flagship caps are seen red', (t) => {
  const { root, outRoot } = built();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const result = audit(outRoot);
  assert.deepEqual(result.violations, [], 'the flagship fixture broke a budget');
  assert.ok(
    result.totals.flagshipBrotli['flagship/caustic.js'] <= PERFORMANCE_BUDGETS.flagshipJsBrotli,
    'the WebGL bundle is over the flagship brotli budget',
  );
  assert.ok(
    result.totals.flagshipBrotli['flagship/caustic-2d.js'] <= PERFORMANCE_BUDGETS.flagshipJsBrotli,
    'the 2D baseline bundle is over the flagship brotli budget',
  );

  const loweredBrotli = audit(outRoot, { ...PERFORMANCE_BUDGETS, flagshipJsBrotli: 1 * KB }).violations;
  assert.ok(
    loweredBrotli.some((line) => /^flagship\/caustic\/index\.html: JS weighs .* over the 1 KB flagship budget/.test(line)),
    'lowering the flagship brotli cap did not flag the WebGL route',
  );
  assert.ok(
    loweredBrotli.some((line) => /^flagship\/caustic-2d\/index\.html: JS weighs .* over the 1 KB flagship budget/.test(line)),
    'lowering the flagship brotli cap did not flag the baseline route',
  );

  const loweredBaseline = audit(outRoot, { ...PERFORMANCE_BUDGETS, flagshipBaselineRaw: 1 * KB }).violations;
  assert.ok(
    loweredBaseline.some((line) => /^flagship\/caustic-2d\.js: weighs .* over the 1 KB 2D baseline allowance/.test(line)),
    'lowering the 2D baseline allowance did not flag the baseline bundle',
  );

  const pagePath = join(outRoot, 'flagship', 'caustic', 'index.html');
  const page = readFileSync(pagePath, 'utf8');
  writeFileSync(pagePath, page.replace('/flagship/caustic.js', '/flagship/caustic-2d.js'));
  const wrongArm = audit(outRoot).violations;
  assert.ok(
    wrongArm.some((line) => /^flagship\/caustic\/index\.html: loads \/flagship\/caustic-2d\.js/.test(line)),
    'the WebGL route was allowed to load the 2D bundle',
  );
  writeFileSync(pagePath, page);

  const articlePath = join(outRoot, 'articles', 'one-step-one-commit', 'index.html');
  const article = readFileSync(articlePath, 'utf8');
  writeFileSync(articlePath, article.replace('</body>', '<script type="module" src="/flagship/caustic.js"></script></body>'));
  const injected = audit(outRoot).violations;
  assert.ok(
    injected.some((line) => /^articles\/one-step-one-commit\/index\.html: loads \/flagship\/caustic\.js/.test(line)),
    'an article page was allowed to load the WebGL bundle',
  );
  writeFileSync(articlePath, article);
});
