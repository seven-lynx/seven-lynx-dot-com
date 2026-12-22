// `02-pages/06`: the dark visual system and the responsive rules are one plain CSS file, and this file
// is what "set" means. It holds the sheet to three things - the colour names the local design document
// states when it is present, the class names the pages actually print, and the responsive and motion
// rules it asks for - and it builds a temp tree rather than reading `dist/`, because a sheet the build does not
// write and a page does not link is a file nobody downloads.
//
// What it deliberately does not do: measure a contrast ratio or a motion budget. That is
// `03-discovery/06`'s step, and two `Verify:` commands overlapping one question is two answers to it.
// What is here is structural, so a rule that is deleted or escapes its guard fails the suite.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import test from 'node:test';

import { buildSite } from '../src/build.js';

/** The sheet, as the build reads it: one file, and the only place a colour is decided. */
const SHEET = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

/** The plan, because the token names and the closed sets are its sentences and not this file's. */
const PLAN_URL = new URL('../docs/plan.md', import.meta.url);
const PLAN_PRESENT = existsSync(PLAN_URL);
const PLAN = PLAN_PRESENT ? readFileSync(PLAN_URL, 'utf8') : '';
const SKIP = PLAN_PRESENT ? false : 'docs/plan.md is local-only and not present in this checkout';

/** The base a GitHub project page is served under, which every link in the tree has to survive. */
const BASE = '/seven-lynx-dot-com/';

/** One page as the parser reads it: front matter, a blank line, the body. */
function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return `${lines.join('\n')}\n`;
}

/** The site's own page: the identity every page title carries beside its own name. */
const SITE = page([
  ['title', 'seven-lynx'],
  ['summary', 'Software and articles, presented equally well.'],
]);

/**
 * The second page of `ARTICLE`'s series: without it the tree would be a list of one, and without a series
 * page at all `test/styles.test.js` would pass on a sheet that never dresses `.series`.
 */
const ARTICLE_PART_TWO = page(
  [
    ['title', '"a-second-part"'],
    ['slug', '"a-second-part"'],
    ['summary', '"One sentence about a-second-part."'],
    ['published', '"2026-12-05"'],
    ['featured', '"false"'],
    ['tags', '[workflow, git]'],
    ['reading_time', '"3"'],
    ['table_of_contents', '"false"'],
    ['series', '"one-step-one-commit"'],
    ['series.part', '"2"'],
  ],
  '## Overview\n\nOne part of the same article.\n\n## Setup\n\nRun it.',
);

/** One project page, carrying the type and the status the sheet keeps a rule for. */
function project(slug, type, status, extra = []) {
  return page(
    [
      ['title', `"${slug}"`],
      ['slug', `"${slug}"`],
      ['summary', `"One sentence about ${slug}."`],
      ['status', `"${status}"`],
      ['type', `"${type}"`],
      ['featured', slug === 'clipspindle' ? '"true"' : '"false"'],
      ['tags', '[cli, tooling]'],
      ...extra,
    ],
    `## Overview\n\n${slug} is one page.`,
  );
}

/** One article, with a contents list, a revision and a code block, so the sheet's reading rules are printed. */
const ARTICLE = page(
  [
    ['title', '"one-step-one-commit"'],
    ['slug', '"one-step-one-commit"'],
    ['summary', '"One sentence about one-step-one-commit."'],
    ['published', '"2026-12-04"'],
    ['updated', '"2026-12-05"'],
    ['featured', '"false"'],
    ['tags', '[workflow, git]'],
    ['reading_time', '"4"'],
    ['table_of_contents', '"true"'],
    ['series', '"one-step-one-commit"'],
    ['series.part', '"1"'],
  ],
  [
    '## Overview',
    '',
    'Run it.',
    '',
    '## Setup',
    '',
    'Install it.',
    '',
    '```sh',
    'npm test',
    '```',
    '',
    '## Where it costs',
    '',
    '| step | cost |',
    '| --- | --- |',
    '| one | an afternoon |',
    '',
  ].join('\n'),
);

/**
 * A temporary tree with every route the navigation links, one page per closed word section 11 states, and
 * one picture - so every class name the site can print is a class name a page here prints.
 */
function site() {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-styles-'));
  const files = {
    'content/site.md': SITE,
    'content/about.md': page(
      [['title', '"About"'], ['summary', '"One line about the person behind the work."']],
      '## About\n\nOne paragraph about the person.',
    ),
    'content/contact.md': page(
      [
        ['title', '"Contact"'],
        ['summary', '"Email is the fastest way to reach me."'],
        ['links.email', '"mailto:seven@example.com"'],
      ],
      '## Contact\n\nWrite to the address above.',
    ),
    'content/projects/clipspindle.md': project('clipspindle', 'application', 'released', [
      ['links.repository', '"https://github.com/seven-lynx/clipspindle"'],
      ['images.1.path', '"images/preview.webp"'],
      ['images.1.alt', '"One window, with one job running."'],
    ]),
    'content/projects/calotype.md': project('calotype', 'library', 'in-development'),
    'content/projects/skyhook.md': project('skyhook', 'cli', 'experimental'),
    'content/projects/houndmind.md': project('houndmind', 'experiment', 'archived'),
    'content/articles/one-step-one-commit.md': ARTICLE,
    'content/articles/a-second-part.md': ARTICLE_PART_TWO,
    'content/images/preview.webp': 'a picture, as far as the build cares\n',
  };
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  return root;
}

/** A path the way `src/build.js` reports it: forward slashes, so an expectation and an output agree. */
const slash = (path) => path.split(sep).join('/');

/** The declarations of the one block every colour is decided in, so a test reads tokens and not rules. */
function rootBlock() {
  const at = SHEET.indexOf(':root {');
  assert.notEqual(at, -1, 'src/styles.css declares no `:root`, so no colour is a token');
  const open = SHEET.indexOf('{', at);
  return SHEET.slice(open + 1, SHEET.indexOf('}', open));
}

/** The declarations of one rule, by its selector: a test that reads a property instead of the sheet. */
function ruleBody(selector) {
  const at = SHEET.indexOf(`\n${selector} {`);
  assert.notEqual(at, -1, `src/styles.css has no \`${selector}\` rule`);
  const open = SHEET.indexOf('{', at);
  return SHEET.slice(open + 1, SHEET.indexOf('}', open));
}

/** Every `@media (prefers-reduced-motion: ...)` block: its query, the text inside its braces and the
 * span it covers. The opener has to begin a line, because the sheet's own comment names the query
 * without being it. */
function motionBlocks() {
  const blocks = [];
  const opener = '\n@media (prefers-reduced-motion';
  let at = SHEET.indexOf(opener);
  while (at !== -1) {
    const open = SHEET.indexOf('{', at);
    let depth = 0;
    let index = open;
    for (; index < SHEET.length; index += 1) {
      if (SHEET[index] === '{') depth += 1;
      else if (SHEET[index] === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    blocks.push({
      query: SHEET.slice(at, open),
      body: SHEET.slice(open + 1, index),
      start: at,
      end: index + 1,
    });
    at = SHEET.indexOf(opener, index);
  }
  return blocks;
}

/** The sheet without its comments: a motion word in a comment is prose, not a rule. */
function code(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** The sheet with every motion block cut out, so whatever remains is unguarded motion. */
function outsideMotion() {
  let text = SHEET;
  for (const block of [...motionBlocks()].sort((left, right) => right.end - left.end)) {
    text = text.slice(0, block.start) + text.slice(block.end);
  }
  return code(text);
}

/** The class names the sheet writes a rule for, read as a set so a rule is one decision and not two. */
function styledClasses() {
  return new Set([...SHEET.matchAll(/\.([a-z][a-z0-9-]*)/g)].map((match) => match[1]));
}

/** The class names one page prints, in the order it prints them. */
function printedClasses(html) {
  return [...html.matchAll(/class="([^"]*)"/g)]
    .flatMap((match) => match[1].split(/\s+/))
    .filter((name) => name !== '');
}

/** One build of the fixture tree: the root to clean up, the files it reported, and the pages it wrote. */
function built(base) {
  const root = site();
  const outRoot = join(root, 'dist');
  const written = buildSite({ contentRoot: join(root, 'content'), outRoot, base });
  const pages = readdirSync(outRoot, { recursive: true })
    .filter((file) => String(file).endsWith('.html'))
    .map((file) => readFileSync(join(outRoot, String(file)), 'utf8'));
  return { root, outRoot, written, pages };
}

/** The closed sets section 11 states, read from the sentences that state them rather than restated here. */
function closedSets() {
  const statuses = /`released`,\s*`in-development`,\s*`experimental`\s+or\s+`archived`/.exec(PLAN);
  assert.ok(statuses !== null, 'docs/plan.md never states the status words as one closed set');
  const types = /`application`,\s*`library`,\s*`cli`\s+or\s+`experiment`/.exec(PLAN);
  assert.ok(types !== null, 'docs/plan.md never states the project types as one closed set');
  const words = (text) => [...text.matchAll(/`([a-z-]+)`/g)].map((match) => match[1]);
  return { statuses: words(statuses[0]), types: words(types[0]) };
}

test('the sheet is one plain CSS file, and it is ASCII', () => {
  assert.ok(SHEET.trim() !== '', 'src/styles.css is empty, so every page arrives in the browser default');
  assert.ok(!SHEET.includes('@import'), 'the sheet imports a second file, and one sheet is one request');
  assert.ok(
    !/https?:\/\//.test(SHEET),
    'the sheet fetches something over the network, and section 15 asks for no third-party asset',
  );
  assert.ok(!SHEET.includes('!important'), 'a rule wins with !important where a selector would do');
  const found = [...SHEET].filter((char) => char.codePointAt(0) > 0x7f);
  assert.equal(found.length, 0, `src/styles.css holds ${found.length} non-ASCII character(s), and a mangled glyph is a defect a reader sees`);
});

test('every colour the plan names is a token in :root, spelled as the plan spells it', { skip: SKIP }, () => {
  const stated = new Set([...PLAN.matchAll(/(--color-[a-z-]+)\s*:/g)].map((match) => match[1]));
  assert.ok(
    stated.size >= 10,
    `docs/plan.md section 9 states ${stated.size} colour tokens, and the suggested set is ten, so the test is reading the wrong sentence`,
  );
  const root = rootBlock();
  for (const name of stated) {
    assert.ok(
      root.includes(`${name}:`),
      `src/styles.css never declares \`${name}\`, so a rule that uses it is a rule with no colour`,
    );
  }
});

// Field Manual's surface tokens: section 9 names these tokens, and the shell declares them in
// `:root`. The names are held to the plan here so a token the plan names and the sheet never declares
// is a red run rather than a colour nobody can use.
const REDESIGN_TOKENS = [
  '--color-grid',
  '--color-panel',
  '--color-accent-glow',
  '--color-code-bg',
  '--color-code-text',
  '--color-border-strong',
  '--text-display',
  '--text-title',
  '--radius-card',
];

test('the plan names the Field Manual tokens', { skip: SKIP }, () => {
  const section9 = PLAN.slice(PLAN.indexOf('## 9. Visual direction'), PLAN.indexOf('## 10. Responsive behavior'));
  for (const name of REDESIGN_TOKENS) {
    assert.ok(
      section9.includes(name),
      `docs/plan.md section 9 never names \`${name}\`, so the sheet has no contract to declare it against`,
    );
  }
});

test('Field Manual declares its tokens, serif display stack, clamp type and plate corner', () => {
  const root = rootBlock();
  for (const name of REDESIGN_TOKENS) {
    assert.ok(
      root.includes(`${name}:`),
      `src/styles.css never declares \`${name}\`, so the design system's new token has no value`,
    );
  }
  assert.match(
    root,
    /--font-display:\s*'Newsreader',\s*'Iowan Old Style',\s*'Palatino Linotype',\s*Georgia,\s*serif/,
    'the display stack is not the Newsreader editorial serif Field Manual names',
  );
  assert.match(root, /--font-body:\s*'Public Sans',/, 'the body stack does not name Public Sans');
  assert.match(root, /--font-mono:\s*'IBM Plex Mono',/, 'the mono stack does not name IBM Plex Mono');
  assert.match(root, /color-scheme:\s*light;/, 'the sheet does not declare the light paper scheme');
  assert.match(root, /--text-display:\s*clamp\(/, 'the hero has no clamp `--text-display` token');
  assert.match(root, /--text-title:\s*clamp\(/, 'a page h1 has no clamp `--text-title` token');
  assert.match(root, /--radius-card:\s*2px;/, 'cards do not carry the 2px corner language');
});

test('the surface carries no radial field or glow, and declares view transitions', () => {
  assert.ok(!SHEET.includes('radial-gradient'), 'the sheet still paints a radial grid or glow');
  assert.ok(!/body::(?:before|after)/.test(SHEET), 'the sheet still prints a fixed background field');
  assert.match(SHEET, /@view-transition\s*\{\s*navigation:\s*auto;/, 'the sheet does not opt into cross-document view transitions');
  assert.match(SHEET, /view-transition-name:\s*site-header/, 'the header carries no view-transition-name for the shell');
  assert.match(SHEET, /view-transition-name:\s*site-footer/, 'the footer carries no view-transition-name for the shell');
});

test('cards take the 2px corner language and no card surface carries a gradient', () => {
  const card = /\.project-card,\s*\.article-card\s*\{([^}]*)\}/.exec(SHEET)?.[1] ?? '';
  assert.match(card, /border-radius:\s*var\(--radius-card\)/, 'a project or article card does not take the 2px corner');
  assert.ok(!/gradient/.test(card), 'a card surface carries a gradient, and section 9 keeps cards flat');
});

test('a rule uses a token and never a shade of its own', () => {
  const rest = SHEET.split(rootBlock()).join('');
  const shades = [...rest.matchAll(/#[0-9a-fA-F]{3,8}/g)].map((match) => match[0]);
  assert.deepEqual(
    shades,
    [],
    `src/styles.css writes ${shades.join(', ')} outside :root, and section 9 makes a new shade a new token`,
  );
  assert.ok(
    !/font-size:\s*[\d.]+px/.test(SHEET),
    'a rule types a size in pixels, and the type scale is the one place a size is decided',
  );
});

/**
 * The one printed class the sheet cannot name: `marked` writes the fence's language onto the code element,
 * so `language-sh` is one of as many again as an article invents. The sheet dresses the family with one prefix
 * selector, and this is that exception priced at a line rather than passed over in silence.
 */
const FENCED = /^language-/;

test('every class the pages print has a rule', (t) => {
  const { root, pages } = built('/');
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const printed = new Set(pages.flatMap(printedClasses));
  assert.ok(
    printed.size >= 25,
    `the fixture printed ${printed.size} class names, and the site prints more than that: the collection is broken, not the sheet`,
  );
  const styled = styledClasses();
  const undressed = [...printed].filter((name) => !styled.has(name) && !FENCED.test(name));
  assert.deepEqual(undressed, [], `src/styles.css has no rule for these class names the pages print: ${undressed.join(', ')}`);
  assert.ok(
    SHEET.includes('[class^="language-"]'),
    'a fenced code block prints a language class, and the sheet dresses none of the family',
  );
});

test('the four status words and the four types are the hooks the sheet colours, and no fifth', { skip: SKIP }, () => {
  const { statuses, types } = closedSets();
  assert.deepEqual(statuses, ['released', 'in-development', 'experimental', 'archived'], 'the status set section 11 states is not four words');
  assert.deepEqual(types, ['application', 'library', 'cli', 'experiment'], 'the type set section 11 states is not four words');
  for (const word of statuses) {
    assert.ok(SHEET.includes(`[data-status="${word}"]`), `src/styles.css has no rule for the status \`${word}\`, so that card is one colour among five`);
  }
  for (const word of types) {
    assert.ok(SHEET.includes(`[data-type="${word}"]`), `src/styles.css has no rule for the type \`${word}\`, so the placeholder says nothing about the work`);
  }
  const statusWords = new Set([...SHEET.matchAll(/\[data-status="([^"]+)"\]/g)].map((match) => match[1]));
  const typeWords = new Set([...SHEET.matchAll(/\[data-type="([^"]+)"\]/g)].map((match) => match[1]));
  assert.deepEqual([...statusWords].sort(), [...statuses].sort(), 'the sheet colours a fifth status, and the set is four');
  assert.deepEqual([...typeWords].sort(), [...types].sort(), 'the sheet colours a fifth type, and the set is four');
});

test('the build writes the sheet, and every page links it under the base', (t) => {
  const root = site();
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const contentRoot = join(root, 'content');
  const outRoot = join(root, 'dist');
  const written = buildSite({ contentRoot, outRoot });
  assert.ok(
    written.includes(slash(join(outRoot, 'styles.css'))),
    'the build did not write dist/styles.css, so every page links a file the site does not serve',
  );
  assert.equal(
    readFileSync(join(outRoot, 'styles.css'), 'utf8'),
    SHEET,
    'the file the build wrote is not the sheet this repository holds, so a page is dressed by something else',
  );

  const pages = readdirSync(outRoot, { recursive: true }).filter((file) => String(file).endsWith('.html'));
  assert.ok(pages.length >= 9, `the fixture wrote ${pages.length} page(s), and the site has nine routes`);
  for (const file of pages) {
    const html = readFileSync(join(outRoot, String(file)), 'utf8');
    assert.ok(
      html.includes('<link rel="stylesheet" href="/styles.css">'),
      `${file} does not link the sheet, so that page is the one a reader sees undressed`,
    );
  }

  const servedRoot = join(root, 'served');
  buildSite({ contentRoot, outRoot: servedRoot, base: BASE });
  for (const file of readdirSync(servedRoot, { recursive: true })) {
    if (!String(file).endsWith('.html')) continue;
    const html = readFileSync(join(servedRoot, String(file)), 'utf8');
    assert.ok(
      html.includes(`<link rel="stylesheet" href="${BASE}styles.css">`),
      `${file} does not carry the base into the sheet's link, so the sheet 404s on a project page`,
    );
  }
});

test('the motion is guarded by one no-preference block and one reduce override', () => {
  const blocks = motionBlocks();
  const guards = blocks.filter(({ query }) => /no-preference/.test(query));
  const reduces = blocks.filter(({ query }) => /\breduce\b/.test(query));
  assert.equal(
    guards.length,
    1,
    'src/styles.css owns no `prefers-reduced-motion: no-preference` block, or more than one, and one guard is one decision',
  );
  assert.equal(
    reduces.length,
    1,
    'src/styles.css owns no `prefers-reduced-motion: reduce` override, or more than one, so the reduce promise is unproved',
  );
  assert.match(
    reduces[0].body,
    /@view-transition\s*\{[^}]*navigation:\s*none/,
    'the reduce override never disables `@view-transition` navigation, so a reader who asked for less motion still gets a page transition',
  );
  const outside = outsideMotion();
  const motion = [...outside.matchAll(/\b(?:transition|animation)\s*:/g)].map((match) => match[0].trim());
  assert.deepEqual(motion, [], `src/styles.css moves ${motion.join(', ')} outside the reduced-motion guard, so a reader who asked for less motion gets it anyway`);
  assert.ok(!outside.includes('@keyframes'), 'a keyframe sits outside the reduced-motion guard');
});

test('the header is sticky with a translucent panel and a solid fallback', () => {
  const header = ruleBody('.site-header');
  assert.match(header, /position:\s*sticky/, 'the header scrolls away instead of staying above the work');
  assert.match(header, /top:\s*0/, 'the sticky header does not pin to the top of the viewport');
  assert.match(header, /z-index:\s*10/, 'the sticky header sits under the page content it overlaps');
  assert.match(
    header,
    /background-color:\s*var\(--color-surface\)/,
    'the header has no solid opacity fallback for a browser without backdrop-filter',
  );
  const supports = /@supports[^{]*backdrop-filter[^{]*\{([\s\S]*?)\n\}/.exec(SHEET)?.[1] ?? '';
  assert.match(
    supports,
    /\.site-header\s*\{[^}]*background-color:\s*var\(--color-panel\)/,
    'the header never uses the translucent panel when backdrop-filter is available',
  );
  assert.match(supports, /backdrop-filter:\s*blur\(/, 'the translucent header does not blur what is behind it');
});

test('the sticky header gives anchor jumps a scroll offset that clears its own height', () => {
  const html = ruleBody('html');
  assert.match(
    html,
    /scroll-padding-top:\s*var\(--scroll-offset\)/,
    'the page declares no scroll-padding-top for the sticky header, so an anchor jump can land under it',
  );
  const root = rootBlock();
  const rem = (name) => Number(new RegExp(`--${name}:\\s*([\\d.]+)rem`).exec(root)?.[1]);
  assert.match(
    root,
    /--scroll-offset:\s*calc\(var\(--space-12\)\s*\+\s*var\(--space-2\)\)/,
    'the narrow-width scroll offset is not the wrapped header height plus a gap',
  );
  const tablet = SHEET.slice(SHEET.indexOf('@media (min-width: 40rem)'));
  assert.match(
    tablet,
    /--scroll-offset:\s*calc\(var\(--space-9\)\s*\+\s*var\(--space-4\)\)/,
    'the tablet scroll offset is not the one-row header height plus a gap',
  );
  const offset = rem('space-9') + rem('space-4');
  const header = 2 * rem('space-5') + rem('text-lg') * 1.1 + 0.0625;
  assert.ok(
    offset > header,
    `the tablet scroll offset is ${offset}rem and the sticky header is about ${header.toFixed(2)}rem tall, so an anchor still lands under it`,
  );
});

test('the active route is marked with a thin underline', () => {
  const rule = ruleBody('.primary-nav a[aria-current]');
  assert.match(rule, /text-decoration:\s*underline/, 'the active route has no underline');
  assert.match(rule, /text-decoration-thickness:\s*1px/, 'the active-route underline is not the thin line the design names');
  assert.match(rule, /text-decoration-color:\s*var\(--color-accent\)/, 'the active-route underline is not in the accent');
});

test('the Night Shift bench is a scoped mobile-first grid with three columns at desktop', () => {
  const bench = ruleBody('.ns-bench');
  assert.match(bench, /display:\s*grid/, 'the bench is not the scoped stage grid');
  assert.match(ruleBody('.ns-home'), /background-color:\s*var\(--ns-void\)/, 'the stage does not paint the void');
  const desktop = SHEET.slice(SHEET.indexOf('@media (min-width: 60rem)'));
  assert.match(
    desktop,
    /\.ns-bench\s*\{[^}]*grid-template-columns:\s*minmax\(13rem, 17rem\)[^}]*\}/,
    'the desktop bench has no three-column grid',
  );
  assert.match(desktop, /\.ledger-grid\s*\{[^}]*grid-template-columns:/, 'the work ledger has no desktop columns');
  assert.ok(!SHEET.includes('.hero'), 'the retired hero rules remain in the sheet');
});

test('the Night Shift home rows and readout cannot overlap or overflow at desktop', () => {
  const row = ruleBody('.ns-row');
  assert.match(row, /grid-template-columns:\s*2rem minmax\(0,\s*1fr\)/, 'the bench row still squeezes the name beside the state column');
  assert.doesNotMatch(row, /minmax\(0, 1fr\) auto/, 'the bench row leaves the state in a third auto column that can overlap the name');
  const name = ruleBody('.ns-name');
  assert.match(name, /grid-column:\s*2/, 'the project name is not in the flexible second column');
  assert.match(name, /overflow-wrap:\s*anywhere/, 'a long project name can still spill into the state text');
  assert.match(ruleBody('.ns-state'), /grid-column:\s*2/, 'the state text is not below the name');
  assert.match(ruleBody('.ns-version'), /grid-column:\s*2/, 'the version is not below the name');
  const title = ruleBody('.ns-readout-title');
  assert.match(title, /font-size:\s*clamp\(2rem,\s*3vw,\s*3rem\)/, 'the readout title is still too wide for its column');
  assert.match(title, /overflow-wrap:\s*anywhere/, 'a long readout title can still clip at the right edge');
  assert.match(ruleBody('.ns-readout-list dd'), /overflow-wrap:\s*anywhere/, 'readout values can still spill out of the right column');
  const desktop = SHEET.slice(SHEET.indexOf('@media (min-width: 60rem)'));
  assert.match(desktop, /\.ns-bench\s*\{[^}]*minmax\(14rem, 18rem\)/, 'the desktop readout column is too narrow for its content');
});

test('the one-shot reveal and hover transforms stay inside the motion budget', () => {
  const guard = motionBlocks().find(({ query }) => /no-preference/.test(query));
  assert.notEqual(guard, undefined, 'src/styles.css has no motion guard to read the budget from');
  const body = code(guard.body);
  const durations = [];
  for (const match of body.matchAll(/(?:^|[;{\s])transition\s*:\s*([^;]+);/g)) {
    for (const part of match[1].split(',')) {
      const duration = part.trim().split(/\s+/).find((token) => /^[\d.]+m?s$/.test(token));
      assert.ok(duration !== undefined, `\`transition: ${match[1].trim()}\` declares no duration`);
      durations.push(duration);
    }
  }
  assert.ok(durations.length > 0, 'the guard declares no transition');
  for (const duration of durations) {
    const ms = duration.endsWith('ms') ? Number(duration.slice(0, -2)) : Number(duration.slice(0, -1)) * 1000;
    assert.ok(ms >= 160 && ms <= 240, `a hover/focus transition runs for ${ms}ms, and the budget is 160-240ms`);
  }
  assert.match(
    body,
    /\.article h1,\s*\.project h1,\s*\.about h1,\s*\.contact h1,\s*\.not-found h1\s*\{[^}]*animation:\s*page-title-reveal 240ms/,
    'the page titles do not reveal over 240ms',
  );
  assert.match(body, /@keyframes page-title-reveal/, 'the page-title reveal declares no keyframes');
  assert.match(body, /animation-duration:\s*220ms/, 'the shared-shell view transition has no 220ms budget');
  assert.match(body, /\.ns-row,\s*\.ns-open,\s*\.ns-all-name\s*\{[^}]*transition:/, 'the bench rows carry no 180ms state transition');
  assert.match(body, /\.ns-plate\s*\{[^}]*transition:\s*border-color 180ms ease, transform 220ms ease/, 'the plate carries no motion budget');
  assert.match(body, /\.work-arrow\s*\{[^}]*transition:\s*transform 180ms ease/, 'the work arrow carries no transition');
  assert.match(body, /::view-transition-old\(page-title\)/, 'the page-title shared transition has no pseudo-element rule');
  const loops = body.split('\n').filter((line) => /\binfinite\b/.test(line));
  assert.ok(
    loops.every((line) => /\.ns-scan \{[^}]*animation: ns-scan 9s linear infinite;/.test(line)),
    'an animation other than the stage scan line repeats forever',
  );
  assert.match(body, /\.project-card:hover,\s*\.project-card:focus-within/, 'focus-within does not mirror hover on a project card');
  assert.match(body, /\.article-card:hover,\s*\.article-card:focus-within/, 'focus-within does not mirror hover on an article card');
});

test('reduced motion turns the one-shot off and leaves every content state', () => {
  const blocks = motionBlocks();
  const reduce = blocks.find(({ query }) => /\breduce\b/.test(query));
  assert.notEqual(reduce, undefined, 'src/styles.css has no `prefers-reduced-motion: reduce` block');
  const stopped = code(reduce.body);
  assert.match(
    stopped,
    /\.article h1,\s*\.project h1,\s*\.about h1,\s*\.contact h1,\s*\.not-found h1\s*\{[^}]*animation:\s*none/,
    'reduced motion leaves the page-title reveal running',
  );
  assert.match(stopped, /@view-transition\s*\{[^}]*navigation:\s*none/, 'reduced motion leaves view transitions running');
  assert.match(stopped, /\.ns-scan \{[^}]*display:\s*none;[^}]*animation:\s*none/, 'reduced motion leaves the scan line running');
  const rule = ruleBody('.ns-wordmark h1');
  assert.ok(
    !/opacity:\s*0\s*[;}]/.test(rule),
    '.ns-wordmark h1 is hidden at rest, so a reader who asked for less motion loses content',
  );
  const guard = blocks.find(({ query }) => /no-preference/.test(query));
  assert.notEqual(guard, undefined, 'src/styles.css has no `prefers-reduced-motion: no-preference` guard');
  const moving = code(guard.body);
  assert.match(
    moving,
    /\.article h1,\s*\.project h1,\s*\.about h1,\s*\.contact h1,\s*\.not-found h1\s*\{[^}]*animation:\s*page-title-reveal 240ms/,
    'the 240ms page-title reveal left the no-preference guard',
  );
});

test('base state is visible, so a browser that never animates hides nothing', () => {
  const title = ruleBody('.ns-wordmark h1');
  assert.ok(!/opacity:\s*0\s*[;}]/.test(title), 'the wordmark is hidden at rest, so a browser that never animates loses it');
  assert.ok(!/clip-path:\s*inset\(0 0 100%/.test(title), 'the wordmark is clipped at rest');
  for (const retired of ['signal-map', 'signal-link', 'signal-node', 'signal-ring', 'hero-signal']) {
    assert.ok(!SHEET.includes(retired), `src/styles.css still carries the retired Signal Map rule ${retired}`);
  }
});

test('the Field Manual state hooks are styled and the built routes print them', (t) => {
  for (const hook of [
    '.ns-row[aria-current]',
    '.toc a[data-active]',
    '.reading-progress[data-ready]',
    '.disclosure[data-open]',
    '.article-with-rail .article-rail',
    '.work-entry-row',
  ]) {
    assert.ok(SHEET.includes(hook), `src/styles.css has no rule for the state hook ${hook}`);
  }
  const { root, outRoot } = built('/');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const home = readFileSync(join(outRoot, 'index.html'), 'utf8');
  assert.ok(home.includes('data-preview="clipspindle"'), 'the built home prints no bench row hook');
  assert.ok(home.includes('data-ns-row'), 'the built home prints no Night Shift index hook');
  assert.ok(home.includes('data-ns-plate-link'), 'the built home prints no selected plate link');
  assert.ok(!home.includes('data-article="one-step-one-commit"'), 'the built home still prints the retired article strip');
  assert.ok(!home.includes('signal-map'), 'the built home still prints the Signal Map');
  const work = readFileSync(join(outRoot, 'work', 'index.html'), 'utf8');
  assert.ok(work.includes('<details class="disclosure">'), 'the built Work index prints no native disclosure');
  const articles = readFileSync(join(outRoot, 'articles', 'index.html'), 'utf8');
  assert.ok(articles.includes('class="search-controls"'), 'the built Articles index prints no search controls');
  assert.ok(articles.includes('class="filters"'), 'the built Articles index prints no topic chips');
  const article = readFileSync(join(outRoot, 'articles', 'one-step-one-commit', 'index.html'), 'utf8');
  assert.ok(article.includes('data-reading-progress'), 'the built article prints no reading-progress rule');
  assert.ok(article.includes('<div class="article-rail">'), 'the built article prints no contents rail');
  assert.ok(article.includes('<nav class="toc"'), 'the built article prints no contents list');
});

test('the Night Shift tokens and scoped stage base are declared', () => {
  const root = rootBlock();
  for (const name of [
    '--ns-void',
    '--ns-steel',
    '--ns-bone',
    '--ns-muted',
    '--ns-ember',
    '--ns-signal',
    '--ns-amber',
    '--ns-line',
    '--ns-line-soft',
    '--ns-display',
    '--ns-mono',
  ]) {
    assert.ok(root.includes(`${name}:`), `src/styles.css never declares \`${name}\``);
  }
  assert.match(SHEET, /--ns-void:\s*#07090b/, 'the Night Shift void is not the dark stage colour');
  assert.match(SHEET, /--ns-ember:\s*#ff5a2e/, 'the Night Shift ember is not the identity accent');
  assert.match(SHEET, /--ns-signal:\s*#8cebff/, 'the Night Shift signal is not the data cyan');
  assert.match(
    SHEET,
    /\.ns-home\s*\{[^}]*background-color:\s*var\(--ns-void\)[^}]*color:\s*var\(--ns-bone\)/,
    'the scoped stage does not paint void behind bone ink',
  );
  assert.match(SHEET, /\.ns-home::before\s*\{[^}]*linear-gradient/, 'the stage has no measurement grid');
  assert.match(SHEET, /\.ns-home \.ns-scan\s*\{[^}]*var\(--ns-line\)/, 'the stage has no scan-line rule');
  const scoped = [...SHEET.matchAll(/([^{}]+)\{([^{}]*var\(--ns-[^}]*)\}/g)];
  assert.ok(scoped.length >= 3, 'the Night Shift tokens are declared and unused');
  for (const [, selector] of scoped) {
    const clean = selector.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    assert.match(
      clean,
      /(\.ns-(home|page|wordmark)\b|^\.ns-)/,
      `\`${clean}\` uses a Night Shift token outside the home scope`,
    );
  }
});

test('the Work floor is a scoped dark hall with numbered bays, chips, lift and dimming', () => {
  const work = ruleBody('.ns-work');
  assert.match(work, /background-color:\s*var\(--ns-void\)/, 'the Work floor does not paint the void');
  assert.match(work, /color:\s*var\(--ns-bone\)/, 'the Work floor does not set its own ink');
  assert.match(SHEET, /\.ns-work::before\s*\{[^}]*linear-gradient/, 'the Work floor has no measurement grid');
  assert.match(ruleBody('.ns-floor'), /display:\s*grid/, 'the Work floor is not the floor grid');
  assert.match(ruleBody('.ns-bays'), /display:\s*grid/, 'the bays are not a numbered grid');
  assert.match(ruleBody('.ns-bay'), /background-color:\s*var\(--ns-steel\)/, 'a bay is not a steel plate');
  assert.match(ruleBody('.ns-bay'), /border-top:\s*2px solid var\(--ns-line\)/, 'a bay has no plate edge');
  assert.match(ruleBody('.ns-bay-slice'), /aspect-ratio:\s*16\/9/, 'the hero slice is not framed 16:9');
  assert.match(
    SHEET,
    /\.ns-work \.filter-chip\s*\{[^}]*background-color:\s*var\(--ns-steel\)[^}]*text-transform:\s*uppercase/,
    'the filter chips are not styled on the dark floor',
  );
  assert.match(
    SHEET,
    /\.ns-work \.filter-chip\[aria-pressed="true"\]\s*\{[^}]*background-color:\s*var\(--ns-ember\)/,
    'the pressed chip is not marked on the floor',
  );
  assert.match(
    SHEET,
    /\.ns-bays\[data-active\]>li:not\(\[data-active\]\)\s*\{[^}]*opacity:\s*\.5/,
    'inactive bays are not quietly dimmed',
  );
  assert.match(
    SHEET,
    /\.ns-bay \.status-stamp\[data-status="released"\]\s*\{[^}]*var\(--ns-signal\)/,
    'the released stamp does not take the signal colour on stage',
  );
  assert.match(
    SHEET,
    /\.ns-bay \.status-stamp\[data-status="in-development"\]\s*\{[^}]*var\(--ns-amber\)/,
    'the in-development stamp does not take amber on stage',
  );
});

test('the Work floor count line stays one left-aligned line instead of four spaced flex items', () => {
  const eyebrow = SHEET.indexOf('.ns-eyebrow {');
  const count = SHEET.indexOf('.ns-count {');
  assert.ok(eyebrow !== -1, 'src/styles.css has no .ns-eyebrow rule to read');
  assert.ok(count > eyebrow, 'the .ns-count rule must follow .ns-eyebrow so it wins on equal specificity');
  assert.match(ruleBody('.ns-count'), /display:\s*block/, 'the count line is still flex and spreads projects, count, of and total across the floor');
});

test('the Work floor lift lives inside the motion guard and the breakpoints lay out the bays', () => {
  const guard = motionBlocks().find(({ query }) => /no-preference/.test(query));
  assert.notEqual(guard, undefined, 'src/styles.css has no motion guard');
  const moving = code(guard.body);
  assert.match(
    moving,
    /\.ns-bay\s*\{[^}]*transition:\s*border-color 180ms ease, transform 180ms ease/,
    'a bay carries no 180ms transition in the guard',
  );
  assert.match(
    moving,
    /\.ns-bay:hover,\s*\.ns-bay:focus-visible,\s*\.ns-bays>li\[data-active\] \.ns-bay\s*\{[^}]*transform:\s*translateY\(-4px\)/,
    'a bay does not lift in the guard',
  );
  assert.match(
    moving,
    /\.ns-work \.filter-chip\s*\{[^}]*transition:\s*color 180ms ease/,
    'the chips carry no state transition in the guard',
  );
  const reduce = motionBlocks().find(({ query }) => /\breduce\b/.test(query));
  assert.notEqual(reduce, undefined, 'src/styles.css has no reduce override');
  const stopped = code(reduce.body);
  assert.match(stopped, /\.ns-bay\s*\{[^}]*transform:\s*none/, 'reduced motion leaves the bay lift on');
  assert.match(stopped, /\.ns-bay,\s*\.ns-work \.filter-chip\s*\{[^}]*transition:\s*none/, 'reduced motion leaves floor transitions on');
  const tablet = SHEET.slice(SHEET.indexOf('@media (min-width: 40rem)'));
  assert.match(tablet, /\.ns-bays\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/, 'the bays do not take two columns on a tablet');
  const desktop = SHEET.slice(SHEET.indexOf('@media (min-width: 60rem)'));
  assert.match(desktop, /\.ns-bays\s*\{[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/, 'the bays do not take three columns at desktop');
  const narrow = SHEET.slice(SHEET.indexOf('@media (max-width: 30rem)'));
  assert.match(narrow, /\.ns-floor\s*\{[^}]*padding:\s*var\(--space-5\) var\(--space-4\)/, 'the floor has no 390px layout rule');
});

test('the sheet stays under the 40 KB raw performance budget', () => {
  const bytes = Buffer.byteLength(SHEET, 'utf8');
  assert.ok(bytes < 40 * 1024, `src/styles.css is ${bytes} bytes, over the 40 KB raw budget`);
});

test('the page is designed narrow first, and code and tables scroll instead of widening the column', () => {
  const breakpoints = [...SHEET.matchAll(/@media\s*\(min-width:\s*([\d.]+)rem\)/g)].map((match) => Number(match[1]));
  assert.ok(
    breakpoints.length >= 2,
    `src/styles.css grows the layout in ${breakpoints.length} step(s), and section 10 asks for a page at 320px, a tablet and a desktop`,
  );
  assert.deepEqual(
    breakpoints,
    [...breakpoints].sort((a, b) => a - b),
    'the breakpoints are not written narrowest first, so the second column arrives before the first',
  );
  assert.ok(
    SHEET.includes('@media (max-width: 30rem)'),
    'src/styles.css has no rule for the narrowest screen the page is designed for',
  );
  assert.ok(
    ruleBody('.body pre').includes('overflow-x: auto'),
    'a code block cannot scroll, so one long line widens the page at 320px',
  );
  assert.ok(
    ruleBody('.body table').includes('overflow-x: auto'),
    'a table cannot scroll, so a wide one pushes the column off the screen',
  );
  assert.ok(
    ruleBody('.body').includes('max-width: var(--width-prose)'),
    'the prose column has no measure, and section 9 asks for a narrower column than the page',
  );
});
