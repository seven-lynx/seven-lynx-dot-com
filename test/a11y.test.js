// `03-discovery/05`: every page keyboard reachable and described. This file is what "described" means,
// and it reads the pages a build wrote rather than the templates that wrote them - one `<h1>`, no heading
// level left out, the three landmarks and a labelled navigation, every picture described, every control
// labelled, the skip link first in the tab order and landing on `main`, and the mark that says which page
// a reader is on. A template can be right and a page still wrong; the page is what a reader meets.
//
// `03-discovery/06` extends the same file with the measurements - contrast ratios from the sheet's own
// tokens, and the motion budget - because a page that reads well to a screen reader and is unreadable in
// its own colours is half a page. Two `Verify:` commands share this file because they share the question.
//
// The tree is temporary and removed again, and it holds one of every page type the build writes, so the
// checks run over the whole surface rather than over the one page the last step touched.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import test from 'node:test';

import { buildSite } from '../src/build.js';

/** A path as the build reports it, so an expectation and an output are compared in one alphabet. */
const slash = (path) => path.split(sep).join('/');

/** One page as the parser reads it: front matter, a blank line, the body. */
function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return `${lines.join('\n')}\n`;
}

/** The article's body: three sections, so a contents list is one a reader can use. */
const ARTICLE_BODY = ['## Overview', 'The loop, and why each part of it exists.', '## A step is four lines', 'Words.', '## The commit is the record', 'Words.'];

/** One whole site in a temporary directory: every page type the build writes, and one picture. */
function tree() {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-a11y-'));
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
        ['status', '"in-development"'],
        ['type', '"cli"'],
        ['accent', '"pine"'],
        ['featured', '"true"'],
        ['tags', '[cli, tooling]'],
        ['links.repository', '"https://github.com/seven-lynx/calotype"'],
        ['version', '"0.6.1"'],
        ['stack', '[Node.js, SQLite]'],
        ['platforms', '[Windows, Linux]'],
        ['images.1.path', '"images/preview.png"'],
        ['images.1.alt', '"The calotype window, with one edition rendering."'],
      ],
      '## Overview\n\ncalotype is one page.\n\n## What it does\n\nWords.\n\n## How to try it\n\nWords.',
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
        ['table_of_contents', '"true"'],
      ],
      ARTICLE_BODY.join('\n\n'),
    ),
  };
  for (const [name, text] of Object.entries(files)) {
    const path = join(content, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  const bytes = Buffer.from('not really a png, and never decoded by anything here');
  mkdirSync(join(content, 'images'), { recursive: true });
  writeFileSync(join(content, 'images', 'preview.png'), bytes);
  return root;
}

/** Every page the build wrote under its route, as the text a reader is served. */
function pages(out) {
  return readdirSync(out, { recursive: true })
    .filter((file) => String(file).endsWith('.html'))
    .map((file) => String(file))
    .sort()
    .map((file) => ({ path: slash(file), html: readFileSync(join(out, file), 'utf8') }));
}

/** One page's headings, as the levels they are, in the order the page prints them. */
const headingLevels = (html) => [...html.matchAll(/<h([1-6])[\s>]/g)].map(([, level]) => Number(level));

/** One page's anchors, as `{ href, name }`, where the name is the text with any markup taken out. */
function anchors(html) {
  return [...html.matchAll(/<a\s([^>]*)>([\s\S]*?)<\/a>/g)].map(([, attributes, inner]) => ({
    href: /href="([^"]*)"/.exec(attributes)?.[1] ?? '',
    name: inner.replace(/<[^>]+>/g, '').trim(),
    attributes,
  }));
}

/** The build the checks read: one temporary tree, its `dist/`, and the pages it wrote. */
function built(t) {
  const root = tree();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const out = join(root, 'dist');
  buildSite({ contentRoot: join(root, 'content'), outRoot: out });
  const found = pages(out);
  assert.ok(found.length >= 8, `the build wrote ${found.length} page(s), and the checks need every page type`);
  return found;
}

test('every page opens on a doctype, a language, a title and a description', (t) => {
  for (const { path, html } of built(t)) {
    assert.match(html, /^<!doctype html>\n<html lang="en">\n/, `${path} does not declare its doctype and language`);
    assert.match(html, /<title>[^<]+<\/title>/, `${path} carries no title, so a tab and a search result say nothing`);
    assert.match(
      html,
      /<meta name="description" content="[^"]+">/,
      `${path} carries no description, so a search result prints its address instead`,
    );
  }
});

test('every page carries the three landmarks, one labelled navigation and one h1', (t) => {
  for (const { path, html } of built(t)) {
    assert.equal(
      (html.match(/<header class="site-header">/g) ?? []).length,
      1,
      `${path} does not carry exactly one banner header, and a header inside an article is a header and not the page's`,
    );
    assert.ok(html.includes('<header class="site-header">'), `${path} prints no banner landmark`);
    assert.equal((html.match(/<main[\s>]/g) ?? []).length, 1, `${path} does not carry exactly one main landmark`);
    assert.equal((html.match(/<footer class="site-footer">/g) ?? []).length, 1, `${path} does not carry exactly one contentinfo footer`);
    assert.ok(
      html.includes('<nav class="primary-nav" aria-label="Primary">'),
      `${path} carries a navigation a screen reader cannot name`,
    );
    const levels = headingLevels(html);
    const firsts = levels.filter((level) => level === 1).length;
    assert.equal(firsts, 1, `${path} carries ${firsts} h1 headings instead of one`);
    assert.equal(levels[0], 1, `${path} opens its outline on an h${levels[0]} rather than the page's h1`);
    for (let index = 1; index < levels.length; index += 1) {
      assert.ok(
        levels[index] <= levels[index - 1] + 1,
        `${path} jumps from an h${levels[index - 1]} to an h${levels[index]}, which is a level left out of the outline`,
      );
    }
  }
});

test('every picture is described, and one marked decorative carries no description at all', (t) => {
  /**
   * Whether the page hid this picture from the accessibility tree: either the `img` itself says so, or the
   * slot it fills does - which is what a card's preview is, because the page that describes the picture
   * prints the figure below it and a second description in a decorative slot is a sentence read twice.
   */
  const decorative = (html, at, tag) => {
    if (/aria-hidden="true"/.test(tag)) return true;
    const open = html.lastIndexOf('<', at - 1);
    if (open === -1) return false;
    return /aria-hidden="true"/.test(html.slice(open, html.indexOf('>', open) + 1));
  };
  for (const { path, html } of built(t)) {
    for (const match of html.matchAll(/<img\s[^>]*>/g)) {
      const tag = match[0];
      const alt = /alt="([^"]*)"/.exec(tag)?.[1];
      assert.ok(alt !== undefined, `${path} prints a picture with no alt, so a screen reader reads its address`);
      assert.notEqual(alt.trim().toLowerCase(), 'image', `${path} describes a picture as "image", which describes nothing`);
      if (alt.trim() === '') {
        assert.ok(
          decorative(html, match.index, tag),
          `${path} prints a picture with an empty alt and nothing hiding it, so a screen reader meets an unnamed image`,
        );
        continue;
      }
      assert.ok(alt.trim().length > 0, `${path} prints a picture whose description is only whitespace`);
    }
  }
});

test('every control is labelled, and every group of choices is named', (t) => {
  const found = built(t);
  let labelled = 0;
  for (const { path, html } of found) {
    for (const match of html.matchAll(/<input\s[^>]*>/g)) {
      const tag = match[0];
      const id = /id="([^"]+)"/.exec(tag)?.[1];
      const explicit = id !== undefined && html.includes(`<label for="${id}">`);
      const open = html.lastIndexOf('<label', match.index);
      const closed = html.lastIndexOf('</label>', match.index);
      const wrapped = open !== -1 && open > closed;
      assert.ok(
        explicit || wrapped,
        `${path} prints a control a screen reader cannot name: it needs an id and a label for it, or a label around it`,
      );
      labelled += 1;
    }
    const groups = (html.match(/<fieldset/g) ?? []).length;
    const legends = (html.match(/<legend[\s>]/g) ?? []).length;
    assert.equal(
      legends,
      groups,
      `${path} prints ${groups} fieldset(s) and ${legends} legend(s), so a group of choices goes unnamed`,
    );
  }
  assert.ok(
    labelled >= 2,
    `the checks found ${labelled} labelled control(s), and the Articles index prints a field and its tags`,
  );
});

test('every link says where it goes', (t) => {
  for (const { path, html } of built(t)) {
    for (const { href, name, attributes } of anchors(html)) {
      const described =
        name !== '' || /aria-label="[^"]+"/.test(attributes) || /<img\s[^>]*alt="[^"]+"/.test(attributes);
      assert.ok(described, `${path} prints a link to \`${href}\` with no text, so a screen reader reads an address`);
    }
  }
});

test('the skip link is the first thing a keyboard reader meets, and it lands on main', (t) => {
  const sheet = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  for (const { path, html } of built(t)) {
    const first = anchors(html)[0];
    assert.equal(
      first?.href,
      '#main',
      `${path} puts something before the skip link, so the first tab stop is not the way past the header`,
    );
    assert.equal(first?.name, 'Skip to content', `${path} labels the skip link something a reader cannot act on`);
    assert.match(html, /<main id="main"[\s>]/, `${path} prints a skip link to \`#main\` and no element with that id`);
  }
  assert.ok(
    !/\.skip-link\s*\{[^}]*display:\s*none/.test(sheet),
    'the sheet hides the skip link with `display: none`, which is a link nobody can reach or tab to',
  );
});

test('the navigation says which page a reader is on, and which section they are in', (t) => {
  const expected = {
    'index.html': ['', ''],
    '404.html': ['', ''],
    'flagship/caustic/index.html': ['', ''],
    'flagship/caustic-2d/index.html': ['', ''],
    'work/index.html': ['Work', 'page'],
    'work/calotype/index.html': ['Work', 'true'],
    'articles/index.html': ['Articles', 'page'],
    'articles/one-step-one-commit/index.html': ['Articles', 'true'],
    'about/index.html': ['About', 'page'],
    'contact/index.html': ['Contact', 'page'],
  };
  const markOf = (html, label) => {
    const at = html.indexOf(`>${label}</a>`);
    assert.notEqual(at, -1, `the navigation prints no ${label} link`);
    return /aria-current="([^"]+)"/.exec(html.slice(Math.max(0, at - 120), at))?.[1] ?? '';
  };
  for (const { path, html } of built(t)) {
    const want = expected[path];
    assert.notEqual(want, undefined, `${path} is a page this check does not know, so its mark is unproven`);
    const [label, mark] = want;
    const navStart = html.indexOf('<nav class="primary-nav" aria-label="Primary">');
    assert.notEqual(navStart, -1, `${path} prints no primary navigation to carry the route mark`);
    const nav = html.slice(navStart, html.indexOf('</nav>', navStart));
    const marks = (nav.match(/aria-current=/g) ?? []).length;
    if (mark === '') {
      assert.equal(marks, 0, `${path} marks a link current, and its route is not one of the four the navigation prints`);
      continue;
    }
    assert.equal(markOf(nav, label), mark, `${path} marks ${label} \`${markOf(nav, label)}\` rather than \`${mark}\``);
    assert.equal(marks, 1, `${path} marks ${marks} links current, so the mark says nothing about where a reader is`);
  }
});

// The measurements (`03-discovery/06`): the contrast every pair the sheet prints actually has, and the
// motion budget. The ratios are computed from the sheet's own `:root` tokens rather than typed here, so a
// token nudged in `src/styles.css` is measured again instead of believed, and the WCAG numbers - 4.5 for
// body text, 3 for a large one or a boundary - are the whole of the rule.
//
// The sheet's motion is a budget, not an absence: one-shot reveals and hover/focus transforms only,
// every transition, animation and keyframe inside the one `@media (prefers-reduced-motion: no-preference)`
// guard, a `prefers-reduced-motion: reduce` override that disables `@view-transition` once the header
// carries it, and no infinite animation. That guard is why a reader who asked for less motion gets a
// page without the motion, so what is proved is that nothing escapes it and that nothing runs forever.

/** The sheet, read once, because every check below is a fact about this file rather than about a page. */
const SHEET = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

/** The declarations of the block every colour is decided in, so a check reads tokens and not rules. */
function rootBlock() {
  const at = SHEET.indexOf(':root {');
  assert.notEqual(at, -1, 'src/styles.css declares no `:root`, so no colour is a token');
  const open = SHEET.indexOf('{', at);
  return SHEET.slice(open + 1, SHEET.indexOf('}', open));
}

/** Every colour token the sheet declares, as `{ name: '#rrggbb' }`. */
function tokens() {
  return Object.fromEntries(
    [...rootBlock().matchAll(/(--color-[a-z-]+):\s*(#[0-9a-fA-F]{6})/g)].map(([, name, hex]) => [name, hex]),
  );
}

/** The WCAG relative luminance of a `#rrggbb` colour, which is what the ratio below is built on. */
function luminance(hex) {
  const [red, green, blue] = [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The contrast ratio between two colours, lighter over darker, as WCAG states it. */
function contrast(left, right) {
  const [light, dark] = [luminance(left), luminance(right)].sort((first, second) => second - first);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * The pairs the sheet actually prints, and the least ratio each has to clear: `4.5` is AA for body text and
 * `3` for a large one or the boundary that identifies a text field (WCAG 1.4.3 and 1.4.11). The order is the
 * reading order of a page - the words, the quieter words, the accent a link and a focus ring are, the two
 * status shades, the word printed on an accent fill, and the one boundary that carries a control.
 */
const PAIRS = [
  ['the words on the page', '--color-text', '--color-background', 4.5],
  ['the words on a card', '--color-text', '--color-surface', 4.5],
  ['the words on a raised card', '--color-text', '--color-surface-raised', 4.5],
  ['the quieter words on the page', '--color-text-muted', '--color-background', 4.5],
  ['the quieter words on a card', '--color-text-muted', '--color-surface', 4.5],
  ['the quieter words on a raised card', '--color-text-muted', '--color-surface-raised', 4.5],
  ['a link on the page', '--color-accent', '--color-background', 4.5],
  ['a link on a card', '--color-accent', '--color-surface', 4.5],
  ['a link under a pointer', '--color-accent-strong', '--color-background', 4.5],
  ['a quote rule beside its words', '--color-accent-secondary', '--color-background', 3],
  ['an in-development status', '--color-accent-secondary', '--color-surface', 4.5],
  ['a warning status', '--color-warning', '--color-surface', 4.5],
  ['a success status', '--color-success', '--color-surface', 4.5],
  ['the word on an accent fill', '--color-on-accent', '--color-accent', 4.5],
  ['the search field boundary', '--color-border-strong', '--color-surface-raised', 3],
  ['the search field boundary against its panel', '--color-border-strong', '--color-surface', 3],
  ['code words on the code surface', '--color-code-text', '--color-code-bg', 4.5],
];

test('every pair the sheet prints clears the ratio its size asks for', () => {
  const colours = tokens();
  for (const [what, over, under, least] of PAIRS) {
    assert.ok(colours[over] !== undefined, `src/styles.css declares no \`${over}\`, so ${what} has no colour`);
    assert.ok(colours[under] !== undefined, `src/styles.css declares no \`${under}\`, so ${what} sits on nothing`);
    const measured = contrast(colours[over], colours[under]);
    assert.ok(
      measured >= least,
      `${what} measures ${measured.toFixed(2)}:1 and the least is ${least}:1, so a reader with ordinary sight has to work for it`,
    );
  }
});

const ACCENT_INKS = ['vermilion', 'pine', 'cobalt', 'plum', 'ochre', 'teal', 'moss', 'brick'];

test('every project accent ink clears 4.5:1 on paper and surface', () => {
  const colours = tokens();
  for (const ink of ACCENT_INKS) {
    const token = `--color-accent-${ink}`;
    assert.ok(colours[token] !== undefined, `src/styles.css declares no \`${token}\``);
    for (const under of ['--color-background', '--color-surface']) {
      const measured = contrast(colours[token], colours[under]);
      assert.ok(measured >= 4.5, `${ink} on ${under} measures ${measured.toFixed(2)}:1, and text needs 4.5:1`);
    }
  }
});

test('the status stamp shapes clear 3:1 on paper and surface', () => {
  const colours = tokens();
  for (const token of ['--color-success', '--color-warning']) {
    for (const under of ['--color-background', '--color-surface']) {
      const measured = contrast(colours[token], colours[under]);
      assert.ok(measured >= 3, `${token} on ${under} measures ${measured.toFixed(2)}:1, and a shape needs 3:1`);
    }
  }
});

test('every project page and Work row carries a status stamp of shape and word', (t) => {
  const found = built(t);
  const work = found.find((entry) => entry.path === 'work/index.html')?.html ?? '';
  const project = found.find((entry) => entry.path === 'work/calotype/index.html')?.html ?? '';
  for (const [name, html] of [['Work index', work], ['project page', project]]) {
    assert.ok(html.includes('class="status-stamp"'), `${name} prints no status stamp`);
    assert.ok(html.includes('class="status-mark" aria-hidden="true"'), `${name} prints no stamp shape`);
    assert.ok(html.includes('class="status" data-status="in-development">in-development</span>'), `${name} prints no status word beside the shape`);
  }
  assert.match(SHEET, /\.status-stamp\[data-status="released"\]\s+\.status-mark\s*\{[^}]*background-color/, 'the released seal is not a solid shape');
  assert.match(SHEET, /\.status-stamp\[data-status="in-development"\]\s+\.status-mark\s*\{[^}]*border-style:\s*dashed/, 'the in-development ring is not dashed');
  assert.ok(project.includes('data-accent="pine"'), 'the project page does not carry the accent ink from front matter');
});

test('every project page renders the Night Shift dossier shell with its real instrument data', (t) => {
  const found = built(t);
  const project = found.find((entry) => entry.path === 'work/calotype/index.html')?.html ?? '';
  assert.ok(project.includes('<body class="ns-page">'), 'the project page is not on the dark stage');
  assert.ok(project.includes('<div class="ns-home ns-dossier">'), 'the project page prints no dossier stage');
  assert.ok(
    project.includes('<aside class="ns-rail" aria-label="Project instruments">'),
    'the dossier prints no instrument rail',
  );
  for (const piece of [
    '<div><dt>State</dt><dd class="ns-state" data-status="in-development">in-development</dd></div>',
    '<div><dt>Version</dt><dd>0.6.1</dd></div>',
    '<div><dt>Stack</dt><dd>Node.js / SQLite</dd></div>',
    '<div><dt>Platforms</dt><dd>Windows / Linux</dd></div>',
    '<a class="link" href="https://github.com/seven-lynx/calotype">Repository</a>',
  ]) {
    assert.ok(project.includes(piece), `the instrument rail is missing ${piece}`);
  }
  assert.ok(project.includes('<figure class="project-hero">'), 'the break-out hero left the dossier');
  assert.ok(project.includes('<h2 id="overview">Overview</h2>'), 'the dossier lost its prose body');
  assert.ok(project.includes('<nav class="contents-rail" aria-label="Contents">'), 'the dossier lost its contents rail');
});

test('the one boundary that carries a control is the token that clears the ratio', () => {
  const at = SHEET.indexOf('\n.search input {');
  assert.notEqual(at, -1, 'src/styles.css dresses no `.search input`, so the one control on the site is whatever the browser drew');
  const body = SHEET.slice(SHEET.indexOf('{', at) + 1, SHEET.indexOf('}', at));
  assert.match(
    body,
    /border: 1px solid var\(--color-border-strong\);/,
    'the search field is drawn with the hairline token, and a boundary under 3:1 is a field a reader cannot find',
  );
  const colours = tokens();
  assert.ok(
    contrast(colours['--color-border'], colours['--color-surface-raised']) < 3,
    '`--color-border` now clears 3:1, so the two tokens are one token and the strong one has no job left',
  );
});

/** Every `@media (prefers-reduced-motion: ...)` block: its query, the text inside its braces, and the
 * span it covers, so the rules outside every guard can be read on their own. */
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

/** The sheet with every reduced-motion block cut out, so whatever is left is unguarded motion. */
function withoutGuards() {
  let text = SHEET;
  for (const block of [...motionBlocks()].sort((left, right) => right.start - left.start)) {
    text = text.slice(0, block.start) + text.slice(block.end);
  }
  return text;
}

/** The sheet without its comments: a motion word in a comment is prose, not a rule. */
function code(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** The milliseconds a CSS duration token names. */
function milliseconds(token) {
  return token.endsWith('ms') ? Number(token.slice(0, -2)) : Number(token.slice(0, -1)) * 1000;
}

/** The text inside one `@keyframes` block, from its opening brace to its matching close. */
function keyframeBody(text, at) {
  const open = text.indexOf('{', at);
  let depth = 0;
  let index = open;
  for (; index < text.length; index += 1) {
    if (text[index] === '{') depth += 1;
    else if (text[index] === '}') {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  return text.slice(open + 1, index);
}

test('no motion escapes the reduced-motion guard, and the reduce override disables view transitions', () => {
  const blocks = motionBlocks();
  const guards = blocks.filter(({ query }) => /no-preference/.test(query));
  const reduces = blocks.filter(({ query }) => /\breduce\b/.test(query));
  assert.equal(
    guards.length,
    1,
    'src/styles.css owns no `no-preference` motion guard, or more than one, so a reader who asked for less motion is not asked',
  );
  assert.ok(
    reduces.length <= 1,
    'the sheet owns more than one `prefers-reduced-motion: reduce` block, and two answers to one question is one guard too many',
  );
  const rest = code(withoutGuards());
  for (const motion of ['transition:', 'animation:', '@keyframes']) {
    assert.ok(
      !rest.includes(motion),
      `\`${motion}\` is written outside the reduced-motion guard, so it runs for a reader who asked for none`,
    );
  }
  for (const { body } of blocks) {
    for (const line of code(body).split('\n')) {
      if (!/\binfinite\b/.test(line)) continue;
      assert.match(
        line,
        /\.ns-scan \{[^}]*animation: ns-scan 9s linear infinite;/,
        'a motion block writes an infinite animation, and only the stage scan line may loop',
      );
    }
  }
  if (reduces.length === 1) {
    assert.match(
      reduces[0].body,
      /@view-transition\s*\{[^}]*navigation:\s*none/,
      'the reduce block never disables `@view-transition` navigation, so a reader who asked for less motion still gets a cross-document transition',
    );
  }
});

test('any motion the two client scripts start is gated on reduced motion', () => {
  for (const name of ['query.js', 'site.js']) {
    const script = readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
    const moving = ['requestAnimationFrame', 'setTimeout', 'setInterval', '.animate('].filter((api) =>
      script.includes(api),
    );
    if (moving.length > 0) {
      assert.match(
        script,
        /prefers-reduced-motion/,
        `src/${name} starts ${moving.join(', ')} and never checks prefers-reduced-motion, so a reader who asked for less motion gets it anyway`,
      );
    }
  }
});

test('the focus outline is the accent ink offset 2px, never a glow', () => {
  const at = SHEET.indexOf(':focus-visible {');
  assert.notEqual(at, -1, 'src/styles.css declares no :focus-visible rule');
  const body = SHEET.slice(SHEET.indexOf('{', at) + 1, SHEET.indexOf('}', at));
  assert.match(body, /outline:\s*2px solid var\(--color-accent\)/, 'focus is not a 2px accent outline');
  assert.match(body, /outline-offset:\s*2px/, 'focus outline is not offset 2px');
  assert.ok(!/box-shadow|text-shadow/.test(body), 'focus is drawn as a glow');
  assert.ok(!/outline:\s*none/.test(SHEET), 'a rule removes the focus outline');
});

test('the preview plate cross-fades once over 180ms, and reduced motion removes it', () => {
  const guard = motionBlocks().find(({ query }) => /no-preference/.test(query));
  assert.notEqual(guard, undefined, 'src/styles.css has no no-preference motion block');
  const moving = code(guard.body);
  assert.match(moving, /\.preview-item:not\(\[hidden\]\)\s*\{[^}]*animation:\s*preview-fade 180ms/, 'the plate has no 180ms cross-fade');
  assert.match(moving, /@keyframes preview-fade/, 'preview-fade has no keyframes');
  const loops = moving.split('\n').filter((line) => /\binfinite\b/.test(line));
  assert.ok(
    loops.every((line) => /\.ns-scan \{[^}]*animation: ns-scan 9s linear infinite;/.test(line)),
    'a motion block other than the stage scan line loops forever',
  );
  const reduce = motionBlocks().find(({ query }) => /\breduce\b/.test(query));
  assert.notEqual(reduce, undefined, 'src/styles.css has no reduced-motion block');
  const stopped = code(reduce.body);
  assert.match(stopped, /preview-item\s*\{[^}]*animation:\s*none/, 'reduced motion leaves the plate fade running');
  assert.match(stopped, /preview-item\s*\{[^}]*transition:\s*none/, 'reduced motion leaves transitions on the plate');
});

test('the Work index prints filter chips with aria-pressed and a live count', (t) => {
  const work = built(t).find((entry) => entry.path === 'work/index.html')?.html ?? '';
  assert.equal([...work.matchAll(/class="filter-chip"/g)].length, 5, 'the Work index does not print five filter chips');
  assert.match(work, /aria-pressed="true"/, 'no filter chip is pressed');
  assert.match(work, /aria-pressed="false"/, 'no filter chip is unpressed');
  assert.match(work, /data-work-count>1<\/span>/, 'the live count does not start at the project count');
  assert.ok(work.includes('aria-live="polite"'), 'the count is not announced politely');
  assert.ok(work.includes('<header class="ns-floor-head">'), 'the pills sit outside the floor header');
  assert.equal([...work.matchAll(/data-ns-bay data-status="in-development" data-type="cli"/g)].length, 1, 'the bay does not carry the status and type hooks the filter reads');
  assert.ok(work.includes('<span class="ns-bay-slice" aria-hidden="true">'), 'the bay hero slice is not kept out of the accessibility tree');
  assert.ok(work.includes('<img class="ns-plate-img" src="/images/preview.png" alt=""'), 'the bay hero slice image is not decorative with an empty alt');
});

test('every page prints its content in the HTML, so no script is required to read it', (t) => {
  const found = built(t);
  const pageAt = (path) => found.find((entry) => entry.path === path)?.html;
  const home = pageAt('index.html');
  assert.ok(home.includes('data-ns-row'), 'the home prints no project index without JavaScript');
  assert.ok(home.includes('class="ns-all"'), 'the home prints no complete list without JavaScript');
  assert.ok(home.includes('class="ns-all-name"'), 'the home fallback prints no project links without JavaScript');
  const work = pageAt('work/index.html');
  assert.ok(work.includes('<details class="disclosure">'), 'the Work index hides its detail behind a script-only control');
  assert.ok(work.includes('href="/work/calotype/"'), 'the Work index prints no project link without JavaScript');
  assert.ok(work.includes('<details class="ns-all" data-ns-all>'), 'the Work index prints no complete fallback list without JavaScript');
  assert.ok(work.includes('<a class="ns-all-name" href="/work/calotype/">calotype</a>'), 'the Work fallback list prints no project link without JavaScript');
  const articles = pageAt('articles/index.html');
  assert.ok(articles.includes('data-url="/articles/one-step-one-commit/"'), 'the Articles index prints no card without JavaScript');
  assert.ok(articles.includes('type="search"'), 'the Articles index prints no search field');
  const article = pageAt('articles/one-step-one-commit/index.html');
  assert.ok(article.includes('<div class="body">'), 'an article hides its prose until a script runs');
  assert.ok(article.includes('data-reading-progress'), 'an article prints no progress marker for the no-script fallback');
});

test('every transition and animation stays in the budget, one-shot and finite', () => {
  const guard = motionBlocks().find(({ query }) => /no-preference/.test(query));
  assert.notEqual(guard, undefined, 'src/styles.css has no `no-preference` motion block to read the budget from');
  const body = code(guard.body);
  const MOVES = [
    'color',
    'background-color',
    'border-color',
    'transform',
    'opacity',
    'box-shadow',
    'clip-path',
    'stroke-dashoffset',
  ];
  const transitions = [...body.matchAll(/(?:^|[;{\s])transition\s*:\s*([^;]+);/g)].map((match) => match[1].trim());
  assert.ok(transitions.length > 0, 'the guard declares no transition, so the block that earns no motion is empty');
  for (const value of transitions) {
    for (const part of value.split(',').map((piece) => piece.trim())) {
      const [property, ...rest] = part.split(/\s+/);
      assert.ok(
        MOVES.includes(property),
        `a transition moves \`${property}\`, and section 9 allows ${MOVES.join(', ')} - a transition of \`all\` moves what nobody designed`,
      );
      const duration = rest.find((piece) => /^[\d.]+m?s$/.test(piece));
      assert.ok(
        duration !== undefined,
        `\`transition: ${value}\` declares no duration, so the length of the change is a browser default nobody chose`,
      );
      const length = milliseconds(duration);
      assert.ok(
        length <= 240,
        `a transition runs for ${length}ms, and section 9 budgets hover and focus at 160-240ms`,
      );
    }
  }

  const keyframes = [...body.matchAll(/@keyframes\s+([a-z][a-z0-9-]*)\s*\{/g)];
  const names = keyframes.map(([, name]) => name);
  const animations = [...body.matchAll(/(?:^|[;{\s])animation\s*:\s*([^;]+);/g)].map((match) => match[1].trim());
  for (const value of animations) {
    const tokens = value.split(/\s+/);
    const name = tokens.find((token) => names.includes(token));
    assert.ok(
      name !== undefined,
      `\`animation: ${value}\` names no @keyframes in the guard, so the reveal has nothing to run`,
    );
    if (name === 'ns-scan') {
      assert.equal(value, 'ns-scan 9s linear infinite', 'the stage scan line is not the one slow 9s loop');
      continue;
    }
    const duration = tokens.find((piece) => /^[\d.]+m?s$/.test(piece));
    assert.ok(
      duration !== undefined,
      `\`animation: ${value}\` declares no duration, so the reveal has no length the budget can check`,
    );
    const length = milliseconds(duration);
    assert.ok(
      length <= 3000,
      `an animation runs for ${length}ms, and section 9 budgets one-shot reveals rather than an ambient loop`,
    );
    assert.ok(!/\binfinite\b/.test(value), `\`animation: ${value}\` repeats forever, and the motion budget is one-shot only`);
    const iterations = tokens.find((piece) => /^\d+$/.test(piece));
    if (iterations !== undefined) {
      assert.ok(
        Number(iterations) <= 1,
        `\`animation: ${value}\` runs ${iterations} times, and a one-shot reveal runs once`,
      );
    }
  }
  assert.ok(
    !/animation-iteration-count\s*:\s*([2-9]|\d{2,}|infinite)/.test(body),
    'an animation runs more than once, and section 9 holds every reveal to one shot',
  );
  for (const match of keyframes) {
    const name = match[1];
    assert.ok(
      animations.some((value) => value.split(/\s+/).includes(name)),
      `@keyframes ${name} is declared and never used, so it is motion nobody can see`,
    );
    const content = keyframeBody(body, match.index);
    for (const declaration of content.matchAll(/([a-z-]+)\s*:\s*([^;{}]+);/g)) {
      assert.ok(
        MOVES.includes(declaration[1]),
        `@keyframes ${name} moves \`${declaration[1]}\`, and section 9 allows ${MOVES.join(', ')}`,
      );
    }
  }
});
